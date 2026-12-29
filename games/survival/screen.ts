import { lerp, lerpAngle, type HostCtx } from '@arcade/sdk'
import { Survival, type Match } from './sim'
export { createView } from './view'
export const createHost = (ctx: HostCtx) => new Survival(ctx)
export function interpolate(a: Match,b: Match,t:number):Match {
  return {...b,time:lerp(a.time,b.time,t),cars:b.cars.map((p,i)=>{
    const q=a.cars[i]
    return q&&p.driver>=0?{...p,x:lerp(q.x,p.x,t),y:lerp(q.y,p.y,t),z:lerp(q.z,p.z,t),a:lerpAngle(q.a,p.a,t),w:lerp(q.w,p.w,t)}:p
  }),actors:b.actors.map((p,i)=>{
    const q=a.actors[i]
    if(!q || p.f!==q.f) return p
    return {...p,x:lerp(q.x,p.x,t),y:lerp(q.y,p.y,t),z:lerp(q.z,p.z,t),a:lerpAngle(q.a,p.a,t),p:lerp(q.p,p.p,t)}
  })}
}

