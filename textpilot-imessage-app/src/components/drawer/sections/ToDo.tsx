"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { sim, useSim } from "@/lib/sim/store";
import type { Task } from "@/lib/sim/types";
import { tick } from "../ink";
import { Said, ShowInThread } from "../Origin";
import { Note, Row, Title } from "../Row";
import { Try } from "../Try";
import { askedFor, orderTasks, sayDue } from "../view";

/** Long enough to see the tick land, and to take it back before the row moves. */
const REST = 900;

export function ToDo() {
  const tasks = useSim((s) => s.world.tasks);
  const [resting, setResting] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!resting.size) return;
    const timer = setTimeout(() => setResting(new Set()), REST);
    return () => clearTimeout(timer);
  }, [resting]);

  if (!tasks.length) return <Try text="Add milk to my list">Nothing to do. Add something the way you’d text a friend.</Try>;
  return (
    <ul>
      {orderTasks(tasks, resting).map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggle={() => {
            setResting((all) => new Set(all).add(task.id));
            sim().toggleTask(task.key);
          }}
        />
      ))}
    </ul>
  );
}

function TaskRow({ task, onToggle }: { task: Task; onToggle: () => void }) {
  const title = useId();
  const due = useSim((s) => (task.due === undefined ? "" : sayDue(task.due, s.world.now)));
  const box = useRef<SVGSVGElement>(null);
  const was = useRef(task.done);

  useLayoutEffect(() => {
    if (task.done && !was.current) tick(box.current!);
    was.current = task.done;
  }, [task.done]);

  return (
    <Row
      item={task}
      look={task.done ? "past" : undefined}
      margin={
        <span className="drawer-lead">
          <span className="drawer-check">
            <input type="checkbox" checked={task.done} onChange={onToggle} aria-labelledby={title} />
            <svg ref={box} viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="9.25" />
              <path d="M6 10.4 8.9 13.3 14.2 7.2" />
            </svg>
          </span>
        </span>
      }
      more={() => <Asked task={task} />}
    >
      <Title id={title}>{task.title}</Title>
      {due && !task.done && <Note part="when">{due}</Note>}
    </Row>
  );
}

function Asked({ task }: { task: Task }) {
  const asked = useSim((s) => askedFor(s.world.messages, task.messageId));
  return (
    <>
      {asked ? <Said>{asked}</Said> : <p className="drawer-note">Part of the sample.</p>}
      <div className="drawer-acts">
        <ShowInThread messageId={task.messageId} />
      </div>
    </>
  );
}
