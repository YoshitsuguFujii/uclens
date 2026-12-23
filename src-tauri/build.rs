use std::path::Path;

const VIEWER: &str = "../dist-viewer/viewer.html";

fn main() {
    println!("cargo:rerun-if-changed={VIEWER}");
    if !Path::new(VIEWER).exists() {
        eprintln!("書き出す HTML の土台がありません。リポジトリの直下で npm run build:viewer を実行してください");
        std::process::exit(1);
    }
    tauri_build::build()
}
