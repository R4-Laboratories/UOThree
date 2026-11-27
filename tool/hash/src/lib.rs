//! BLAKE3 for the UOThree page: the chaining value of one 1 MiB piece, and a whole hash, from BLAKE3's own crate.
//!
//! The page writes bytes into `window()` and calls `piece(len, index)` or the `whole_*` functions; each answer is 32
//! bytes at `answer()`. Nothing is allocated per call. tool/viewer/hasher.mjs holds this module to the JavaScript
//! piece table (tool/viewer/pieces.mjs) and to prism-code's BLAKE3 before it is used.

use blake3::hazmat::HasherExt;

/// One piece: 1 MiB, the size of a piece in tool/viewer/pieces.mjs and in Hologram's piece table.
const PIECE: usize = 1 << 20;

static mut WINDOW: [u8; PIECE] = [0; PIECE];
static mut ANSWER: [u8; 32] = [0; 32];
static mut WHOLE: Option<blake3::Hasher> = None;

#[no_mangle]
pub extern "C" fn window() -> *mut u8 {
    core::ptr::addr_of_mut!(WINDOW) as *mut u8
}

#[no_mangle]
pub extern "C" fn window_size() -> usize {
    PIECE
}

#[no_mangle]
pub extern "C" fn answer() -> *const u8 {
    core::ptr::addr_of!(ANSWER) as *const u8
}

fn window_bytes(len: usize) -> &'static [u8] {
    let len = len.min(PIECE);
    // SAFETY: one thread; the page writes `len` bytes into WINDOW before each call, and nothing else holds it.
    unsafe { &(&(*core::ptr::addr_of!(WINDOW)))[..len] }
}

fn set_answer(bytes: &[u8; 32]) {
    // SAFETY: one thread; the page reads ANSWER only after the call returns.
    unsafe { *core::ptr::addr_of_mut!(ANSWER) = *bytes }
}

/// The chaining value of piece number `index`: the `len` bytes in the window, as the subtree BLAKE3 builds for them
/// at that position in a larger object. Never a root: an object of one piece is hashed whole.
#[no_mangle]
pub extern "C" fn piece(len: usize, index: u64) {
    let mut hasher = blake3::Hasher::new();
    hasher.set_input_offset(index * PIECE as u64);
    hasher.update(window_bytes(len));
    set_answer(&hasher.finalize_non_root());
}

/// A whole hash, fed through the window in parts: reset, update once per part, finish.
#[no_mangle]
pub extern "C" fn whole_reset() {
    // SAFETY: one thread.
    unsafe { *core::ptr::addr_of_mut!(WHOLE) = Some(blake3::Hasher::new()) }
}

#[no_mangle]
pub extern "C" fn whole_update(len: usize) {
    // SAFETY: one thread.
    if let Some(hasher) = unsafe { (*core::ptr::addr_of_mut!(WHOLE)).as_mut() } {
        hasher.update(window_bytes(len));
    }
}

#[no_mangle]
pub extern "C" fn whole_finish() {
    // SAFETY: one thread.
    if let Some(hasher) = unsafe { (*core::ptr::addr_of_mut!(WHOLE)).take() } {
        set_answer(hasher.finalize().as_bytes());
    }
}
