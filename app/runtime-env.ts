export interface AppRuntimeEnv { DB: D1Database }
let runtimeEnv: AppRuntimeEnv | undefined;
export function setRuntimeEnv(env:AppRuntimeEnv){runtimeEnv=env}
export function getRuntimeEnv(){if(!runtimeEnv?.DB)throw new Error("D1 binding is unavailable");return runtimeEnv}
