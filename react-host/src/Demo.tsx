import { useEffect, useState } from "react";
import { GraftApp, useGraftHost, useHostEvent, useHostMethod, useInstance } from "@graftweb/react/host";

const TASKS = "dev.graft.example.tasks";

export function Demo() {
  const host = useGraftHost();
  const [log, setLog] = useState<string[]>([]);
  const note = (line: string) => setLog((l) => [line, ...l]);

  // The app's package, built by apps/react-tasks (graft() of @graftweb/vite-plugin): a .graft is only data.
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    host.apps.install({ url: new URL("../apps/react-tasks/dist/tasks.graft", location.href).href }).then(
      (app) => {
        note(`installed ${app.appId} ${app.activeVersion}`);
        setInstalled(true);
      },
      (e) => note("install failed: " + e.message),
    );
  }, [host]);

  // Host methods and events, registered while this component is mounted.
  useHostMethod("tasks.owner", () => "Ada");
  useHostEvent("tasks.added", (p: { text: string }, ev) => note(`tasks.added from ${ev.source.kind === "app" ? ev.source.appId : "host"}: ${p.text}`), { from: "*" });

  const [list, setList] = useState("Today");
  const [shown, setShown] = useState(true);
  const { instance, state } = useInstance(TASKS);

  return (
    <>
      <aside>
        <h1>React host</h1>
        <p>
          State: <span id="state">{state ?? "none"}</span>
        </p>
        <label>
          List <input id="list" value={list} onChange={(e) => setList(e.target.value)} />
        </label>
        <div>
          <button id="count" disabled={!instance} onClick={async () => note(`tasks.count → ${await instance!.call("tasks.count")}`)}>
            Count open tasks
          </button>
          <button id="clear" onClick={() => host.emit("tasks.clear", {})}>Clear done tasks</button>
          <button id="toggle" onClick={() => setShown((s) => !s)}>{shown ? "Hide" : "Show"} the app</button>
        </div>
        <ol id="log">
          {log.map((l, i) => (
            <li key={log.length - i}>{l}</li>
          ))}
        </ol>
      </aside>
      <main>
        {installed && shown && (
          // params go to the app as app.context.params; keepAlive: hiding hibernates it, showing resumes it.
          <GraftApp
            appId={TASKS}
            params={{ list }}
            keepAlive
            title="Tasks"
            style={{ height: "100%" }}
            fallback={<p>Loading the app…</p>}
            errorFallback={(error, retry) => (
              <p>
                The app failed: {String((error as Error)?.message ?? error)} <button onClick={retry}>Retry</button>
              </p>
            )}
            onStateChange={(s) => note("state " + s)}
          />
        )}
      </main>
    </>
  );
}
