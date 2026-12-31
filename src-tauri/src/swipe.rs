use std::ptr::NonNull;

use block2::RcBlock;
use objc2_app_kit::{NSEvent, NSEventMask};
use tauri::{AppHandle, Manager};

use crate::MAIN_WINDOW;

/// DOM の MouseEvent の button。画面は、マウスの戻る・進むボタンとして受ける。
const BACK_BUTTON: u8 = 3;
const FORWARD_BUTTON: u8 = 4;

/// マウスの戻る・進むボタンを、左右のスワイプとして送る設定ソフトがある。WebKit は、これを画面に渡さない。
pub fn forward_to_screen(app: &AppHandle) {
    let app = app.clone();
    let handler = RcBlock::new(move |event: NonNull<NSEvent>| {
        // SAFETY: AppKit は、呼び出しの間は有効なイベントを渡す
        if let Some(button) = button_of(unsafe { event.as_ref() }.deltaX())
            && let Some(window) = app.get_webview_window(MAIN_WINDOW)
        {
            // 画面を閉じている途中なら、移る先も無い
            let _ =
                window.eval(format!("window.dispatchEvent(new MouseEvent('mouseup', {{ button: {button}, cancelable: true }}))"));
        }
        event.as_ptr()
    });
    // SAFETY: handler は、受け取ったイベントをそのまま返す
    let monitor = unsafe { NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::Swipe, &handler) };
    // アプリが終わるまで受け続ける
    std::mem::forget(monitor);
}

/// スワイプの始まりは、左右の動きが 0 で届く。
fn button_of(delta_x: f64) -> Option<u8> {
    if delta_x > 0.0 {
        Some(BACK_BUTTON)
    } else if delta_x < 0.0 {
        Some(FORWARD_BUTTON)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 右へのスワイプは戻るボタン_左へのスワイプは進むボタンとし_動きの無い始まりの知らせでは移らない() {
        assert_eq!(button_of(1.0), Some(3));
        assert_eq!(button_of(-1.0), Some(4));
        assert_eq!(button_of(0.0), None);
    }
}
