import type { Task, WsTask } from "../../types";
import t1 from "./track-1";
import t2 from "./track-2";
import t3 from "./track-3";
import t4 from "./track-4";
import t5 from "./track-5";
import t6 from "./track-6";
import t7 from "./track-7";
import t8 from "./track-8";

export const TASKS: Task[] = [...t1, ...t2, ...t3, ...t4, ...t5, ...t6, ...t8];

export function tasksForLesson(lessonId: string): Task[] {
  return TASKS.filter((t) => t.lessonId === lessonId);
}

export const WS_TASKS: WsTask[] = t7;

export function wsTasksForLesson(lessonId: string): WsTask[] {
  return WS_TASKS.filter((t) => t.lessonId === lessonId);
}
