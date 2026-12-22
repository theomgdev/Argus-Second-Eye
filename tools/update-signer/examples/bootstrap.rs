use argus_update_signature::SecretKey;
use base64::{Engine, engine::general_purpose::STANDARD};
use std::io::IsTerminal;
fn main() -> anyhow::Result<()> {
    // Invoked only by the local bootstrap wrapper, which protects stdout with DPAPI.
    anyhow::ensure!(
        !std::io::stdout().is_terminal()
            && std::env::var("SECOND_EYE_PROTECT").as_deref() == Ok("DPAPI"),
        "use the protected bootstrap"
    );
    let mut bytes = [0u8; 64];
    getrandom::fill(&mut bytes).map_err(|_| anyhow::anyhow!("Windows RNG failed"))?;
    let password = STANDARD.encode(&bytes[32..]);
    let pq = SecretKey::from_seed(bytes[..32].try_into()?);
    bytes.fill(0);
    let pair = minisign::KeyPair::generate_encrypted_keypair(
        minisign::KeyAlgorithm::Ed25519,
        Some(password.clone()),
    )?;
    println!("{}", STANDARD.encode(pair.pk.to_box()?.to_string()));
    println!("{}", pq.public_key());
    println!("{}", STANDARD.encode(pair.sk.to_box(None)?.to_string()));
    println!("{password}");
    println!("{}", pq.encode().as_str());
    Ok(())
}
