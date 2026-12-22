//! Optional observations of TCP peers, grouped with the ordinary UTC history
//! day for deletion, moves and retention. No socket owns a process-wide rate.
use super::{DAY_MS, files::day_path, owned_directory};
use crate::{Snapshot, connections::Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::{File, OpenOptions};
use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::IpAddr;
use std::path::Path;

const FILE_LIMIT: u64 = 16 * 1024 * 1024;
const ROW_LIMIT: u64 = 1024;
const TABLE_LIMIT: usize = 4096;
const MAGIC: &[u8] = b"ARGUS-PEERS-1\n";
const FULL: &[u8] = b"!limit\n";

#[derive(Clone, Copy, Debug, Hash, PartialEq, Eq, Serialize, Deserialize)]
struct Key(u32, Option<i64>, IpAddr, u16, u16);

// Keep day files compact. Names are untrusted and bounded even on read.
#[derive(Serialize, Deserialize)]
struct Row(i64, Key, Option<String>, String);

#[derive(Default)]
pub struct Recorder {
    previous: HashMap<Key, (i64, &'static str)>,
    day: Option<i64>,
}

fn open(path: &Path, append: bool) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.read(true).append(append).create(append);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        use windows::Win32::Storage::FileSystem::FILE_FLAG_OPEN_REPARSE_POINT;
        options.custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0);
    }
    let file = options.open(path)?;
    if !file.metadata()?.is_file() {
        return Err(io::ErrorKind::InvalidData.into());
    }
    #[cfg(windows)]
    {
        use std::os::windows::io::AsRawHandle;
        use windows::Win32::Foundation::HANDLE;
        use windows::Win32::Storage::FileSystem::{
            BY_HANDLE_FILE_INFORMATION, FILE_ATTRIBUTE_REPARSE_POINT, GetFileInformationByHandle,
        };
        let mut info = BY_HANDLE_FILE_INFORMATION::default();
        // SAFETY: the file owns the handle throughout this call.
        unsafe { GetFileInformationByHandle(HANDLE(file.as_raw_handle()), &mut info) }
            .map_err(io::Error::other)?;
        if info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0 || info.nNumberOfLinks != 1 {
            return Err(io::ErrorKind::InvalidData.into());
        }
    }
    Ok(file)
}

fn header(file: &mut File) -> io::Result<()> {
    let mut header = [0; MAGIC.len()];
    file.read_exact(&mut header)?;
    if header != MAGIC {
        return Err(io::ErrorKind::InvalidData.into());
    }
    Ok(())
}

impl Recorder {
    /// Called on a background worker. Emit new sockets, state changes and a
    /// heartbeat once a minute. Do not infer an uninterrupted connection.
    pub fn record(
        &mut self,
        dir: &Path,
        now: i64,
        snapshot: &Snapshot,
        sockets: &[Connection],
    ) -> io::Result<()> {
        let day = now.div_euclid(DAY_MS);
        let path = day_path(dir, day).with_extension("argus-peers-v1");
        if self.day != Some(day) || !path.try_exists()? {
            self.previous.clear();
            self.day = Some(day);
        }
        let owners: HashMap<_, _> = snapshot
            .processes
            .iter()
            .filter(|p| {
                !p.stale
                    && p.create_time.0 > 0
                    && p.create_time.0 <= now
                    && now.abs_diff(snapshot.timestamp) <= super::MAX_CADENCE_MS as u64
            })
            .map(|p| (p.pid, p))
            .collect();
        let mut next = HashMap::new();
        let mut buf = Vec::new();
        for socket in sockets {
            if socket.protocol != "tcp" || socket.pid == 0 {
                continue;
            }
            let (Some(address), Some(port), Some(state)) =
                (&socket.remote_address, socket.remote_port, socket.state)
            else {
                continue;
            };
            let Ok(ip) = address.parse::<IpAddr>() else {
                continue;
            };
            if ip.is_unspecified() || port == 0 || matches!(state, "listen" | "timeWait" | "closed")
            {
                continue;
            }
            let owner = owners.get(&socket.pid);
            let key = Key(
                socket.pid,
                owner.map(|p| p.create_time.0),
                ip,
                port,
                socket.local_port,
            );
            if next.contains_key(&key) {
                continue;
            }
            if next.len() == TABLE_LIMIT {
                buf.extend_from_slice(b"!sample\n");
                break;
            }
            if let Some(&(at, old)) = self.previous.get(&key)
                && old == state
                && now >= at
                && now - at < 60_000
            {
                next.insert(key, (at, old));
                continue;
            }
            let name = owner.map(|p| {
                p.name
                    .chars()
                    .filter(|c| !c.is_control())
                    .take(128)
                    .collect()
            });
            serde_json::to_writer(&mut buf, &Row(now, key, name, state.to_owned()))?;
            buf.push(b'\n');
            next.insert(key, (now, state));
        }
        if !buf.is_empty() {
            let _marker = owned_directory(dir)?;
            let mut file = open(&path, true)?;
            let mut len = file.metadata()?.len();
            if len == 0 {
                file.write_all(MAGIC)?;
                len = MAGIC.len() as u64;
            } else {
                header(&mut file)?;
            }
            if len.saturating_add(buf.len() as u64 + FULL.len() as u64) > FILE_LIMIT {
                use std::io::{Seek, SeekFrom};
                let mut tail = [0; FULL.len()];
                file.seek(SeekFrom::End(-(FULL.len() as i64)))?;
                file.read_exact(&mut tail)?;
                if tail != FULL && len + FULL.len() as u64 <= FILE_LIMIT {
                    file.write_all(FULL)?;
                }
            } else {
                file.write_all(&buf)?;
            }
        }
        self.previous = next;
        Ok(())
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Observation {
    pub observed_ms: i64,
    pub pid: u32,
    pub process_start_ms: Option<i64>,
    pub sampled_name: Option<String>,
    pub remote_address: IpAddr,
    pub remote_port: u16,
    pub local_port: u16,
    pub state: String,
}

pub struct Filter {
    pub from: i64,
    pub to: i64,
    pub pid: Option<u32>,
    pub port: Option<u16>,
    pub address: Option<IpAddr>,
    pub offset: usize,
    pub limit: usize,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub observations: Vec<Observation>,
    pub more: bool,
    pub partial: bool,
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::history::{
        self,
        tests::{proc, temp_dir},
    };

    fn socket() -> Connection {
        Connection {
            protocol: "tcp",
            pid: 22,
            local_port: 54000,
            remote_port: Some(443),
            remote_address: Some("2001:db8::42".into()),
            state: Some("established"),
            ..Default::default()
        }
    }

    fn filter(at: i64) -> Filter {
        Filter {
            from: at,
            to: at + DAY_MS,
            pid: Some(22),
            port: Some(443),
            address: Some("2001:db8::42".parse().unwrap()),
            offset: 0,
            limit: 200,
        }
    }

    #[test]
    fn tcp_history_deduplicates_and_survives_pid_reuse_and_midnight() {
        let dir = temp_dir("tcp-midnight");
        let at = 20_737 * DAY_MS - 30_000;
        let mut snap = Snapshot {
            timestamp: at,
            processes: vec![proc(22, "first.exe", 0., 0)],
            ..Default::default()
        };
        let mut writer = Recorder::default();
        let mut row = socket();
        for dt in [0, 5000, 10000] {
            writer
                .record(&dir, at + dt, &snap, std::slice::from_ref(&row))
                .unwrap();
        }
        snap.processes[0].name = "second.exe".into();
        snap.processes[0].create_time = crate::ProcessBirthMs(at + 14000);
        writer
            .record(&dir, at + 15000, &snap, std::slice::from_ref(&row))
            .unwrap();
        row.state = Some("closeWait");
        writer
            .record(&dir, at + 20000, &snap, std::slice::from_ref(&row))
            .unwrap();
        writer.record(&dir, at + 30000, &snap, &[row]).unwrap();
        let mut f = filter(at);
        let page = query(&dir, &f).unwrap();
        assert_eq!(page.observations.len(), 4);
        assert_eq!(
            page.observations[0].sampled_name.as_deref(),
            Some("first.exe")
        );
        assert_eq!(page.observations[1].process_start_ms, Some(at + 14000));
        assert_eq!(page.observations[2].state, "closeWait");
        assert!(!page.partial);
        f.limit = 1;
        f.offset = 1;
        let page = query(&dir, &f).unwrap();
        assert!(page.more);
        assert_eq!(
            page.observations[0].sampled_name.as_deref(),
            Some("second.exe")
        );
        f.to = at + 15000;
        assert!(query(&dir, &f).unwrap().observations.is_empty());
        f.to = f.from + DAY_MS + 1;
        assert!(query(&dir, &f).is_err());
        let mut opts = history::HistoryOptions::default();
        opts.limit.days = Some(1);
        history::maintain_at(&dir, opts, 20737, 20737, || false).unwrap();
        assert_eq!(query(&dir, &filter(at)).unwrap().observations.len(), 1);
        history::clear(&dir).unwrap();
        assert!(query(&dir, &filter(at)).unwrap().observations.is_empty());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn idle_table_is_not_rewritten_every_five_seconds() {
        let dir = temp_dir("tcp-idle");
        let at = 20737 * DAY_MS;
        let path = day_path(&dir, 20737).with_extension("argus-peers-v1");
        let mut snap = Snapshot {
            timestamp: at,
            processes: vec![proc(22, "example.exe", 0., 0)],
            ..Default::default()
        };
        let mut writer = Recorder::default();
        let rows: Vec<_> = (50000..50100)
            .map(|local_port| Connection {
                local_port,
                ..socket()
            })
            .collect();
        writer.record(&dir, at, &snap, &rows).unwrap();
        let first = path.metadata().unwrap().len();
        for i in 1..12 {
            snap.timestamp = at + i * 5000;
            writer.record(&dir, snap.timestamp, &snap, &rows).unwrap();
            assert_eq!(path.metadata().unwrap().len(), first);
        }
        snap.timestamp = at + 60000;
        writer.record(&dir, snap.timestamp, &snap, &rows).unwrap();
        let page = query(&dir, &filter(at)).unwrap();
        assert_eq!(page.observations.len(), 200);
        assert!(!page.more);
        assert!(!page.partial);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn tcp_history_bounds_and_unknown_owners() {
        let dir = temp_dir("tcp-bounds");
        let at = 20737 * DAY_MS;
        let mut writer = Recorder::default();
        let snap = Snapshot::default();
        let rows = [
            Connection {
                protocol: "udp",
                ..socket()
            },
            Connection { pid: 0, ..socket() },
            Connection {
                remote_address: None,
                ..socket()
            },
            Connection {
                state: Some("listen"),
                ..socket()
            },
            socket(),
        ];
        writer.record(&dir, at, &snap, &rows).unwrap();
        let mut f = filter(at);
        let page = query(&dir, &f).unwrap();
        assert_eq!(page.observations.len(), 1);
        assert!(page.observations[0].sampled_name.is_none());
        f.port = Some(80);
        assert!(query(&dir, &f).unwrap().observations.is_empty());
        let path = day_path(&dir, 20737).with_extension("argus-peers-v1");
        let mut file = OpenOptions::new().append(true).open(&path).unwrap();
        file.write_all(b"broken\n").unwrap();
        assert!(query(&dir, &f).unwrap().partial);
        drop(file);
        // Windows append-only handles cannot extend a fixture with set_len.
        OpenOptions::new()
            .write(true)
            .open(&path)
            .unwrap()
            .set_len(FILE_LIMIT - 16)
            .unwrap();
        writer.record(&dir, at + 60000, &snap, &rows).unwrap();
        assert_eq!(
            path.metadata().unwrap().len(),
            FILE_LIMIT - 16 + FULL.len() as u64
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn tcp_history_rejects_foreign_files_and_links() {
        let dir = temp_dir("tcp-link");
        let path = day_path(&dir, 20737).with_extension("argus-peers-v1");
        let other = dir.join("other");
        std::fs::write(&other, MAGIC).unwrap();
        std::fs::hard_link(&other, &path).unwrap();
        assert!(open(&path, true).is_err());
        assert!(open(&path, false).is_err());
        std::fs::remove_file(&path).unwrap();
        std::fs::write(&path, b"foreign content").unwrap();
        assert!(
            Recorder::default()
                .record(&dir, 20737 * DAY_MS, &Snapshot::default(), &[socket()])
                .is_err()
        );
        assert_eq!(std::fs::read(&path).unwrap(), b"foreign content");
        std::fs::remove_dir_all(dir).unwrap();
    }
}

/// Reads at most two bounded files, stopping at the first extra match.
pub fn query(dir: &Path, f: &Filter) -> io::Result<Page> {
    if f.from >= f.to || f.to.abs_diff(f.from) > DAY_MS as u64 || !(1..=200).contains(&f.limit) {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let mut page = Page::default();
    let mut skip = f.offset;
    for day in f.from.div_euclid(DAY_MS)..=(f.to - 1).div_euclid(DAY_MS) {
        let path = day_path(dir, day).with_extension("argus-peers-v1");
        let mut file = match open(&path, false) {
            Ok(file) => file,
            Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
            Err(e) => return Err(e),
        };
        header(&mut file)?;
        page.partial |= file.metadata()?.len() > FILE_LIMIT;
        let mut reader = BufReader::new(file.take(FILE_LIMIT));
        let mut line = Vec::new();
        loop {
            line.clear();
            if reader
                .by_ref()
                .take(ROW_LIMIT)
                .read_until(b'\n', &mut line)?
                == 0
            {
                break;
            }
            if !line.ends_with(b"\n") {
                page.partial = true;
                break;
            }
            let Ok(Row(at, Key(pid, birth, ip, remote, local), name, state)) =
                serde_json::from_slice(&line)
            else {
                page.partial = true;
                continue;
            };
            if !(f.from..f.to).contains(&at)
                || f.pid.is_some_and(|p| p != pid)
                || f.port.is_some_and(|p| p != remote)
                || f.address.is_some_and(|a| a != ip)
            {
                continue;
            }
            if skip > 0 {
                skip -= 1;
                continue;
            }
            if page.observations.len() == f.limit {
                page.more = true;
                return Ok(page);
            }
            page.observations.push(Observation {
                observed_ms: at,
                pid,
                process_start_ms: birth,
                sampled_name: name,
                remote_address: ip,
                remote_port: remote,
                local_port: local,
                state,
            });
        }
    }
    Ok(page)
}
