//! Path of Building's `manifest.xml`: its version, where its files come from, and the SHA-1
//! of every file. PoB's own updater uses the same file; OpenExile reads it to download and
//! update the PoB copy that runs as its calculation engine.
//!
//! Plain functions without Tauri, so they can be tested away from Windows.

/// PoB's release branch. Its own updater reads this branch too.
pub const MANIFEST_URL: &str =
    "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/master/manifest.xml";
const BRANCH: &str = "master";
/// Files are only ever downloaded from PoB's own repository.
const TRUSTED_SOURCE: &str = "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/";

#[derive(Debug, Clone, PartialEq)]
pub struct ManifestFile {
    /// Path as PoB lists it, relative to the folder of its part.
    pub name: String,
    pub part: String,
    pub sha1: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Manifest {
    pub version: String,
    /// (part, base URL with the branch filled in)
    pub sources: Vec<(String, String)>,
    pub files: Vec<ManifestFile>,
}

/// Files the engine needs that PoB's manifest does not list.
const EXTRA_PROGRAM: [&str; 1] = ["_SimpleGraphic.def.lua"];

/// One file to have in an install: where it goes and where it comes from.
#[derive(Debug, Clone, PartialEq)]
pub struct Wanted {
    /// Path inside the install folder, with `/` separators.
    pub path: String,
    pub url: String,
    /// Empty for the few files PoB's manifest does not list.
    pub sha1: String,
}

/// Reads the value of `name="..."` from one tag.
fn attr<'a>(tag: &'a str, name: &str) -> Option<&'a str> {
    let key = format!(" {name}=\"");
    let start = tag.find(&key)? + key.len();
    let len = tag[start..].find('"')?;
    Some(&tag[start..start + len])
}

/// The manifest is a flat list of `<Version>`, `<Source>` and `<File>` tags, one per line.
pub fn parse(text: &str) -> Result<Manifest, String> {
    if !text.contains("<PoBVersion>") {
        return Err("This is not a Path of Building manifest.".into());
    }
    let mut version = None;
    let mut sources = Vec::new();
    let mut files = Vec::new();
    for raw in text.split('<').skip(1) {
        let tag = raw.split('>').next().unwrap_or("");
        let tag = format!(" {}", tag.trim_end_matches('/').trim());
        if tag.starts_with(" Version ") {
            version = attr(&tag, "number").map(str::to_string);
        } else if tag.starts_with(" Source ") {
            // Platform-specific sources hold PoB's Windows program, which is not used.
            if attr(&tag, "platform").is_some() && attr(&tag, "part") != Some("runtime") {
                continue;
            }
            if let (Some(part), Some(url)) = (attr(&tag, "part"), attr(&tag, "url")) {
                sources.push((part.to_string(), url.replace("{branch}", BRANCH)));
            }
        } else if tag.starts_with(" File ") {
            if let (Some(name), Some(part), Some(sha1)) = (attr(&tag, "name"), attr(&tag, "part"), attr(&tag, "sha1")) {
                files.push(ManifestFile {
                    name: unescape(&name.replace("{space}", " ")),
                    part: part.to_string(),
                    sha1: sha1.to_ascii_lowercase(),
                });
            }
        }
    }
    let version = version.ok_or("The Path of Building manifest has no version.")?;
    if files.is_empty() {
        return Err("The Path of Building manifest lists no files.".into());
    }
    Ok(Manifest { version, sources, files })
}

fn unescape(text: &str) -> String {
    text.replace("&amp;", "&").replace("&apos;", "'").replace("&quot;", "\"").replace("&lt;", "<").replace("&gt;", ">")
}

/// Compares dotted version numbers such as "0.26.0" and "0.26.1". Parts that are not
/// numbers count as 0.
pub fn is_newer(candidate: &str, current: &str) -> bool {
    let parse = |v: &str| -> Vec<u64> { v.trim_start_matches('v').split('.').map(|p| p.parse().unwrap_or(0)).collect() };
    let (a, b) = (parse(candidate), parse(current));
    for i in 0..a.len().max(b.len()) {
        let (x, y) = (a.get(i).copied().unwrap_or(0), b.get(i).copied().unwrap_or(0));
        if x != y {
            return x > y;
        }
    }
    false
}

/// A tree folder name such as "0_4" or "1_0" as numbers, for finding the newest.
fn tree_version(dir: &str) -> Option<(u64, u64)> {
    let (major, minor) = dir.split_once('_')?;
    Some((major.parse().ok()?, minor.parse().ok()?))
}

/// The newest passive tree folder the manifest lists, such as "1_0".
pub fn latest_tree(manifest: &Manifest) -> Option<String> {
    manifest
        .files
        .iter()
        .filter(|f| f.part == "tree")
        .filter_map(|f| f.name.strip_prefix("TreeData/")?.split('/').next())
        .filter(|dir| tree_version(dir).is_some())
        .max_by_key(|dir| tree_version(dir))
        .map(str::to_string)
}

/// A file name is only used if it stays inside the install folder.
fn safe_name(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('/')
        && !name.contains('\\')
        && !name.contains(':')
        && name.split('/').all(|part| !part.is_empty() && part != "." && part != "..")
}

/// The files the engine needs, laid out the way PoB expects:
///
/// - `src/...` PoB's program and the newest passive tree (older trees are left out; they
///   are only needed for old builds),
/// - `runtime/lua/...` the Lua libraries PoB loads (its Windows program and DLLs are not
///   used),
/// - `LICENSE.md`, kept with the copy as its licence requires.
pub fn wanted(manifest: &Manifest) -> Result<Vec<Wanted>, String> {
    let tree = latest_tree(manifest).ok_or("The Path of Building manifest lists no passive tree.")?;
    let tree_prefix = format!("TreeData/{tree}/");
    let source = |part: &str| -> Result<&str, String> {
        let url = manifest
            .sources
            .iter()
            .find(|(p, _)| p == part)
            .map(|(_, url)| url.as_str())
            .ok_or_else(|| format!("The Path of Building manifest has no source for \"{part}\"."))?;
        if !url.starts_with(TRUSTED_SOURCE) || !url.ends_with('/') {
            return Err(format!("Refusing an unexpected download address: {url}"));
        }
        Ok(url)
    };
    let mut out = Vec::new();
    for file in &manifest.files {
        if !safe_name(&file.name) {
            return Err(format!("Refusing an unsafe file name in the manifest: {}", file.name));
        }
        let path = match file.part.as_str() {
            "default" if file.name == "LICENSE.md" => file.name.clone(),
            "program" => format!("src/{}", file.name),
            "tree" => {
                let versioned = file.name.strip_prefix("TreeData/").and_then(|rest| rest.split('/').next()).and_then(tree_version).is_some();
                if versioned && !file.name.starts_with(&tree_prefix) {
                    continue;
                }
                format!("src/{}", file.name)
            }
            "runtime" if file.name.starts_with("lua/") => format!("runtime/{}", file.name),
            _ => continue,
        };
        let base = source(&file.part)?;
        out.push(Wanted { path, url: format!("{base}{}", encode_path(&file.name)), sha1: file.sha1.clone() });
    }
    // PoB's headless stand-in for its graphics library is not in the manifest (its own
    // program does not need it), so it has no checksum. It comes from the same branch.
    let program = source("program")?;
    for name in EXTRA_PROGRAM {
        out.push(Wanted { path: format!("src/{name}"), url: format!("{program}{name}"), sha1: String::new() });
    }
    if !out.iter().any(|w| w.path == "src/Launch.lua") {
        return Err("The Path of Building manifest does not list Launch.lua.".into());
    }
    Ok(out)
}

/// Percent-encodes what a URL path cannot hold as is (spaces, mostly).
fn encode_path(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    for b in name.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'/' | b'-' | b'_' | b'.' | b'~' => out.push(b as char),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = r#"<?xml version='1.0' encoding='UTF-8'?>
<PoBVersion>
	<Version number="0.26.0" />
	<Source part="default" url="https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{branch}/" />
	<Source part="runtime" platform="win32" url="https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{branch}/runtime/" />
	<Source part="program" url="https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{branch}/src/" />
	<Source part="tree" url="https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{branch}/src/" />
	<File name="changelog.txt" part="default" sha1="ed83382c26fee520b2827e6c23873ff782642d56" />
	<File name="LICENSE.md" part="default" sha1="E81BD01E60CDF8646F3308EC71FA0E8E638D544E" />
	<File name="Launch.lua" part="program" sha1="1111111111111111111111111111111111111111" />
	<File name="Data/Bases/axe.lua" part="program" sha1="2222222222222222222222222222222222222222" />
	<File name="TreeData/0_4/tree.lua" part="tree" sha1="3333333333333333333333333333333333333333" />
	<File name="TreeData/1_0/tree.lua" part="tree" sha1="4444444444444444444444444444444444444444" />
	<File name="TreeData/legion/tree-legion.lua" part="tree" sha1="5555555555555555555555555555555555555555" />
	<File name="lua/dkjson.lua" part="runtime" sha1="6666666666666666666666666666666666666666" />
	<File name="Path{space}of{space}Building-PoE2.exe" part="runtime" platform="win32" sha1="7777777777777777777777777777777777777777" />
	<File name="SimpleGraphic/Fonts/Bitstream{space}Vera.tga" part="runtime" sha1="8888888888888888888888888888888888888888" />
</PoBVersion>"#;

    #[test]
    fn reads_version_sources_and_files() {
        let m = parse(SAMPLE).unwrap();
        assert_eq!(m.version, "0.26.0");
        assert_eq!(m.files.len(), 10);
        assert_eq!(m.files[1].sha1, "e81bd01e60cdf8646f3308ec71fa0e8e638d544e");
        assert_eq!(m.files[8].name, "Path of Building-PoE2.exe");
        assert!(m.sources.iter().any(|(p, u)| p == "program" && u.contains("/master/src/")));
    }

    #[test]
    fn picks_only_what_the_engine_needs() {
        let m = parse(SAMPLE).unwrap();
        assert_eq!(latest_tree(&m).as_deref(), Some("1_0"));
        let w = wanted(&m).unwrap();
        let paths: Vec<&str> = w.iter().map(|w| w.path.as_str()).collect();
        assert_eq!(
            paths,
            [
                "LICENSE.md",
                "src/Launch.lua",
                "src/Data/Bases/axe.lua",
                "src/TreeData/1_0/tree.lua",
                "src/TreeData/legion/tree-legion.lua",
                "runtime/lua/dkjson.lua",
                "src/_SimpleGraphic.def.lua"
            ]
        );
        assert_eq!(
            w[1].url,
            "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/master/src/Launch.lua"
        );
        assert_eq!(
            w[5].url,
            "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/master/runtime/lua/dkjson.lua"
        );
    }

    #[test]
    fn refuses_other_hosts_and_unsafe_names() {
        let other = SAMPLE.replace("https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{branch}/src/", "https://example.com/src/");
        assert!(wanted(&parse(&other).unwrap()).unwrap_err().contains("unexpected download address"));
        let unsafe_name = SAMPLE.replace("Data/Bases/axe.lua", "../../evil.lua");
        assert!(wanted(&parse(&unsafe_name).unwrap()).unwrap_err().contains("unsafe file name"));
        assert!(parse("<html>not found</html>").is_err());
    }

    #[test]
    fn compares_versions() {
        assert!(is_newer("0.26.1", "0.26.0"));
        assert!(is_newer("0.27.0", "0.26.9"));
        assert!(is_newer("1.0", "0.99.99"));
        assert!(!is_newer("0.26.0", "0.26.0"));
        assert!(!is_newer("0.25.9", "0.26.0"));
        assert!(is_newer("v0.26.1", "0.26"));
    }

    #[test]
    fn encodes_spaces() {
        assert_eq!(encode_path("Fonts/Bitstream Vera.tga"), "Fonts/Bitstream%20Vera.tga");
    }
}
