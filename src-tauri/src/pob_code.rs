//! Path of Building build codes: the build's XML, zlib-compressed, in URL-safe base64.
//! Guide sites (Mobalytics, Maxroll, pobb.in) share builds this way.
//!
//! PoB's headless mode has no zlib, so the app packs and unpacks codes itself.

use std::io::{Read, Write};

use base64::engine::general_purpose::URL_SAFE;
use base64::engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig};
use base64::Engine as _;
use flate2::read::ZlibDecoder;
use flate2::write::ZlibEncoder;
use flate2::Compression;

/// Real codes are a few kB; the XML inside is rarely over 1 MB.
const MAX_CODE: usize = 2_000_000;
const MAX_XML: u64 = 20_000_000;

const LENIENT: GeneralPurposeConfig = GeneralPurposeConfig::new().with_decode_padding_mode(DecodePaddingMode::Indifferent);

/// Turns a pasted code into the build's XML.
pub fn decode(code: &str) -> Result<String, String> {
    let code: String = code.chars().filter(|c| !c.is_whitespace()).collect();
    if code.is_empty() {
        return Err("Paste a Path of Building code first.".into());
    }
    if code.len() > MAX_CODE {
        return Err("That code is too long to be a build.".into());
    }
    if code.starts_with("http") {
        return Err("That is a link. Paste the build code itself (Path of Building: Import/Export, Generate).".into());
    }
    let bytes = GeneralPurpose::new(&base64::alphabet::URL_SAFE, LENIENT)
        .decode(&code)
        .or_else(|_| GeneralPurpose::new(&base64::alphabet::STANDARD, LENIENT).decode(&code))
        .map_err(|_| "That is not a Path of Building code.".to_string())?;
    let mut xml = String::new();
    ZlibDecoder::new(&bytes[..])
        .take(MAX_XML)
        .read_to_string(&mut xml)
        .map_err(|_| "That is not a Path of Building code.".to_string())?;
    if !xml.contains("<PathOfBuilding") {
        return Err("That code does not hold a Path of Building build.".into());
    }
    Ok(xml)
}

/// Turns build XML into a code PoB and guide sites accept.
pub fn encode(xml: &str) -> String {
    let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
    // Writing to a Vec cannot fail.
    encoder.write_all(xml.as_bytes()).expect("in-memory write");
    let bytes = encoder.finish().expect("in-memory write");
    URL_SAFE.encode(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::engine::general_purpose::STANDARD;

    const XML: &str = "<?xml version=\"1.0\"?>\n<PathOfBuilding2><Build className=\"Witch\"/></PathOfBuilding2>";

    #[test]
    fn round_trip() {
        let code = encode(XML);
        assert!(!code.contains('+') && !code.contains('/'));
        assert_eq!(decode(&code).unwrap(), XML);
    }

    #[test]
    fn accepts_standard_base64_and_line_breaks() {
        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(XML.as_bytes()).unwrap();
        let code = STANDARD.encode(encoder.finish().unwrap());
        let wrapped = format!("{}\n{}", &code[..10], &code[10..]);
        assert_eq!(decode(&wrapped).unwrap(), XML);
    }

    #[test]
    fn explains_bad_input() {
        assert!(decode("").unwrap_err().contains("Paste"));
        assert!(decode("https://pobb.in/abc").unwrap_err().contains("link"));
        assert!(decode("not a code!").unwrap_err().contains("not a Path of Building code"));
        assert!(decode(&encode("<html/>")).unwrap_err().contains("does not hold"));
    }
}
