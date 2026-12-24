import { useEffect, useState } from "react";
import { useGraft, useGraftContext, useGraftEvent, useGraftMethod, useStorageFile } from "@graftweb/react/app";

interface Task {
  text: string;
  done: boolean;
}

export function Tasks() {
  const app = useGraft();
  // app.context follows the host: a change of the <GraftApp params> re-renders this.
  const { params } = useGraftContext();

  // The list lives in the host's storage, in this app's private domain; it follows changes from other instances.
  const [json, save, { loading }] = useStorageFile("app", "tasks.json");
  const tasks: Task[] = json ? JSON.parse(json) : [];
  const store = (next: Task[]) => save(JSON.stringify(next));

  // A host method.
  const [owner, setOwner] = useState("…");
  useEffect(() => {
    app.call("host", "tasks.owner").then((o) => setOwner(String(o)));
  }, [app]);

  // A method the host calls, and a host event this app follows.
  useGraftMethod("tasks.count", () => tasks.filter((t) => !t.done).length);
  useGraftEvent("tasks.clear", () => store(tasks.filter((t) => !t.done)), { from: "host" });

  const [text, setText] = useState("");
  const add = async () => {
    if (!text) return;
    await store([...tasks, { text, done: false }]);
    app.emit("tasks.added", { text });
    setText("");
  };

  return (
    <>
      <h1 id="title">
        {String(params.list ?? "Tasks")} <small>· {owner}</small>
      </h1>
      <form onSubmit={(e) => (e.preventDefault(), void add())}>
        <input id="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="A task" disabled={loading} />
        <button id="add">Add</button>
      </form>
      <ul id="tasks">
        {tasks.map((t, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => store(tasks.map((u, j) => (j === i ? { ...u, done: !u.done } : u)))} /> {t.text}
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
