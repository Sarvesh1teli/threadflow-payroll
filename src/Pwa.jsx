import React, { useEffect, useState } from "react";
const INSTALL_PAUSE_KEY = "payroll-install-remind-after";
function standalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true
  );
}
function pauseInstall() {
  try {
    localStorage.setItem(INSTALL_PAUSE_KEY, String(Date.now() + 30 * 86400000));
  } catch {}
}
function installPaused() {
  try {
    return Number(localStorage.getItem(INSTALL_PAUSE_KEY)) > Date.now();
  } catch {
    return false;
  }
}
export function Pwa() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [install, setInstall] = useState(null);
  const [waiting, setWaiting] = useState(null);
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    const prompt = (event) => {
      event.preventDefault();
      if (!standalone() && !installPaused()) setInstall(event);
    };
    const installed = () => {
      pauseInstall();
      setInstall(null);
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    window.addEventListener("beforeinstallprompt", prompt);
    window.addEventListener("appinstalled", installed);
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          if (reg.waiting) setWaiting(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              )
                setWaiting(worker);
            });
          });
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
      window.removeEventListener("beforeinstallprompt", prompt);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  async function installApp() {
    await install.prompt();
    await install.userChoice;
    pauseInstall();
    setInstall(null);
  }
  function update() {
    if (!window.confirm("Refresh Payroll? Finish or save any open form first."))
      return;
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    waiting.postMessage("ACTIVATE_UPDATE");
  }
  if (!offline && !install && !waiting) return null;
  return (
    <div className="pwa-status" role="status">
      {offline ? (
        <span>Offline — reconnect before saving work or payments.</span>
      ) : (
        <>
          <span>
            {waiting
              ? "Payroll update available. Save open work before refreshing."
              : "Install ThreadFlow Payroll for easy access."}
          </span>
          {waiting && <button onClick={update}>Refresh</button>}
          {install && !waiting && (
            <>
              <button onClick={installApp}>Install App</button>
              <button
                onClick={() => {
                  pauseInstall();
                  setInstall(null);
                }}
              >
                Not now
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
