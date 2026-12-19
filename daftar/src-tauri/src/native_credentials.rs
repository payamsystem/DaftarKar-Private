//! Narrow native refresh-token storage boundary.
//!
//! The service and account identifiers are fixed. No arbitrary credential CRUD,
//! browser storage, file fallback, or raw OS error is exposed to the WebView.

const SERVICE: &str = "ir.payamsystem.daftar.sync";
const ACCOUNT: &str = "native-refresh-token";
const STORAGE_ERROR: &str = "Secure credential storage is unavailable.";

#[cfg(any(
    target_os = "windows",
    target_os = "macos",
    target_os = "linux",
    target_os = "android",
    target_os = "ios"
))]
mod os_store {
    use std::sync::Mutex;

    use keyring_core::{Entry, Error as KeyringError};

    use super::{ACCOUNT, SERVICE, STORAGE_ERROR};

    static CREDENTIAL_LOCK: Mutex<()> = Mutex::new(());
    static STORE_READY: Mutex<bool> = Mutex::new(false);

    fn initialize_store() -> Result<(), ()> {
        let mut ready = STORE_READY.lock().map_err(|_| ())?;
        if *ready {
            return Ok(());
        }

        #[cfg(test)]
        {
            let store = keyring_core::mock::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        #[cfg(all(not(test), target_os = "windows"))]
        {
            let store = windows_native_keyring_store::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        #[cfg(all(not(test), target_os = "macos"))]
        {
            let store = apple_native_keyring_store::keychain::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        #[cfg(all(not(test), target_os = "linux"))]
        {
            let store = zbus_secret_service_keyring_store::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        #[cfg(all(not(test), target_os = "android"))]
        {
            // Tauri Mobile initializes ndk-context; no custom MainActivity JNI hook is needed.
            let store = android_native_keyring_store::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        #[cfg(all(not(test), target_os = "ios"))]
        {
            // Use Protected Data, not the macOS Login Keychain. Default config is local-only.
            let store = apple_native_keyring_store::protected::Store::new().map_err(|_| ())?;
            keyring_core::set_default_store(store);
        }

        *ready = true;
        Ok(())
    }

    fn entry() -> Result<Entry, String> {
        initialize_store().map_err(|_| STORAGE_ERROR.to_owned())?;
        Entry::new(SERVICE, ACCOUNT).map_err(|_| STORAGE_ERROR.to_owned())
    }

    /// The zbus Secret Service backend exposes a synchronous keyring API backed by
    /// Tokio. Run it on a plain OS thread to avoid nested Tokio-runtime failures.
    fn run_store_operation<T, F>(operation: F) -> Result<T, String>
    where
        T: Send + 'static,
        F: FnOnce() -> Result<T, String> + Send + 'static,
    {
        #[cfg(target_os = "linux")]
        {
            std::thread::spawn(operation)
                .join()
                .map_err(|_| STORAGE_ERROR.to_owned())?
        }

        #[cfg(not(target_os = "linux"))]
        {
            operation()
        }
    }

    pub fn get_refresh_token() -> Result<Option<String>, String> {
        run_store_operation(|| {
            let _guard = CREDENTIAL_LOCK.lock().map_err(|_| STORAGE_ERROR.to_owned())?;
            let credential = entry()?;
            match credential.get_password() {
                Ok(token) if !token.is_empty() => Ok(Some(token)),
                Ok(_) => Err(STORAGE_ERROR.to_owned()),
                Err(KeyringError::NoEntry) => Ok(None),
                Err(_) => Err(STORAGE_ERROR.to_owned()),
            }
        })
    }

    pub fn set_refresh_token(token: String) -> Result<(), String> {
        if token.is_empty() {
            return Err(STORAGE_ERROR.to_owned());
        }
        run_store_operation(move || {
            let _guard = CREDENTIAL_LOCK.lock().map_err(|_| STORAGE_ERROR.to_owned())?;
            entry()?.set_password(&token).map_err(|_| STORAGE_ERROR.to_owned())
        })
    }

    pub fn delete_refresh_token() -> Result<(), String> {
        run_store_operation(|| {
            let _guard = CREDENTIAL_LOCK.lock().map_err(|_| STORAGE_ERROR.to_owned())?;
            let credential = entry()?;
            match credential.delete_credential() {
                Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
                Err(_) => Err(STORAGE_ERROR.to_owned()),
            }
        })
    }
}

#[tauri::command]
pub async fn sync_get_refresh_token() -> Result<Option<String>, String> {
    #[cfg(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    ))]
    {
        tauri::async_runtime::handle()
            .spawn_blocking(os_store::get_refresh_token)
            .await
            .map_err(|_| STORAGE_ERROR.to_owned())?
    }
    #[cfg(not(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    )))]
    { Err(STORAGE_ERROR.to_owned()) }
}

#[tauri::command]
pub async fn sync_set_refresh_token(token: String) -> Result<(), String> {
    #[cfg(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    ))]
    {
        tauri::async_runtime::handle()
            .spawn_blocking(move || os_store::set_refresh_token(token))
            .await
            .map_err(|_| STORAGE_ERROR.to_owned())?
    }
    #[cfg(not(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    )))]
    { let _ = token; Err(STORAGE_ERROR.to_owned()) }
}

#[tauri::command]
pub async fn sync_delete_refresh_token() -> Result<(), String> {
    #[cfg(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    ))]
    {
        tauri::async_runtime::handle()
            .spawn_blocking(os_store::delete_refresh_token)
            .await
            .map_err(|_| STORAGE_ERROR.to_owned())?
    }
    #[cfg(not(any(
        target_os = "windows",
        target_os = "macos",
        target_os = "linux",
        target_os = "android",
        target_os = "ios"
    )))]
    { Err(STORAGE_ERROR.to_owned()) }
}

#[cfg(test)]
mod tests {
    use super::{ACCOUNT, SERVICE};

    #[test]
    fn credential_identity_is_fixed_and_application_scoped() {
        assert_eq!(SERVICE, "ir.payamsystem.daftar.sync");
        assert_eq!(ACCOUNT, "native-refresh-token");
    }

    #[test]
    fn credential_commands_round_trip_and_delete_using_the_mock_store() {
        assert_eq!(super::os_store::get_refresh_token().unwrap(), None);
        super::os_store::set_refresh_token("test-refresh-token".to_owned()).unwrap();
        assert_eq!(
            super::os_store::get_refresh_token().unwrap(),
            Some("test-refresh-token".to_owned())
        );
        super::os_store::delete_refresh_token().unwrap();
        assert_eq!(super::os_store::get_refresh_token().unwrap(), None);
    }

    #[test]
    fn credential_commands_reject_empty_refresh_tokens() {
        assert!(super::os_store::set_refresh_token(String::new()).is_err());
    }
}
