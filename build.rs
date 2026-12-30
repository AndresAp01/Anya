use std::{env, fs, path::Path};

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    // Rust sin Visual Studio no trae la biblioteca de enlace de advapi32. Una dependencia
    // la pide pero no usa ninguna función suya, así que basta con un archivo vacío. Si
    // algún día hiciera falta de verdad, el enlazador fallará con "undefined symbol".
    if env::var("CARGO_CFG_TARGET_ABI").as_deref() == Ok("llvm") {
        let salida = env::var("OUT_DIR").unwrap();
        fs::write(Path::new(&salida).join("libadvapi32.a"), b"!<arch>\n").unwrap();
        println!("cargo:rustc-link-search=native={salida}");
    }
}
