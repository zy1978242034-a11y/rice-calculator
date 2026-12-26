// Compact automatic, SI units. The reference point is the centre of the rear axle.
// Local -Z is forward. Positive Y rotation turns left, positive steering turns right.
// Simplified dry, level-road model. The constants are tuning values, not OEM data.
const WB = 2.60, TRACK = 1.47, WIDTH = 1.70, LENGTH = 4.05, REAR = 0.75;
const MID = LENGTH / 2 - REAR, RADIUS = Math.hypot(WIDTH / 2, LENGTH / 2);
const LOCK = 3 * Math.PI, FRONT_LOCK = Math.atan(WB / 3.8);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const toward = (x, y, step) => x + clamp(y - x, -step, step);
const unit = v => clamp(+v || 0, 0, 1);
export const dimensions = Object.freeze({
  wheelbase: WB, track: TRACK, width: WIDTH, length: LENGTH, rear: REAR,
  front: LENGTH - REAR, center: MID, maxWheel: LOCK, maxDelta: FRONT_LOCK
});

// Exact integration of a constant-curvature rear axle arc, also valid in reverse.
// Using the midpoint and sinc instead of subtracting two near-equal coordinates
// keeps this stable with very small steering corrections and very short moves.
function arc(p, car, k, s) {
  const a = -0.5 * k * s, r = Math.abs(a) < 1e-7 ? s : s * Math.sin(a) / a;
  p.x = car.x - r * Math.sin(car.yaw + a);
  p.z = car.z - r * Math.cos(car.yaw + a);
  p.yaw = car.yaw + 2 * a;
  p.sn = Math.sin(p.yaw);
  p.cs = Math.cos(p.yaw);
  p.cx = p.x - MID * p.sn;
  p.cz = p.z - MID * p.cs;
}

// Minimum overlap along both vehicle axes and both obstacle axes (OBB SAT).
// Negative means separated. Obstacles are centred, with local width X and depth Z.
function penetration(p, obj) {
  const u = Math.sin(obj.yaw || 0), v = Math.cos(obj.yaw || 0);
  const dx = obj.x - p.cx, dz = obj.z - p.cz;
  const c = Math.abs(v * p.cs + u * p.sn), s = Math.abs(v * p.sn - u * p.cs);
  const w = obj.w / 2, d = obj.d / 2;
  return Math.min(
    WIDTH / 2 + c*w + s*d - Math.abs(dx*p.cs - dz*p.sn),
    LENGTH / 2 + s*w + c*d - Math.abs(dx*p.sn + dz*p.cs),
    w + c*WIDTH/2 + s*LENGTH/2 - Math.abs(dx*v - dz*u),
    d + s*WIDTH/2 + c*LENGTH/2 - Math.abs(dx*u + dz*v)
  );
}

export class Car {
  constructor() {
    this.maxWheel = LOCK;
    this._near = [];
    this._p = {};
    this.reset();
  }

  reset(x = 0, z = 0, yaw = 0) {
    Object.assign(this, { x, z, yaw, v: 0, gear: 'P', park: false, brake: 0,
      wheel: 0, delta: 0, accel: 0, hit: false, contactSpeed:0, scrape:false, travel: 0, curvature: 0,
      lateral: 0, _pressure: 0, _motor: 0 });
  }

  get kmh() { return 3.6 * Math.abs(this.v); }

  // Ackermann: the two front wheels roll about the same instantaneous centre.
  get frontAngles() {
    const t = Math.tan(this.delta), offset = t * TRACK / (2 * WB);
    return { left: Math.atan(t / (1 + offset)), right: Math.atan(t / (1 - offset)) };
  }

  shift(g) {
    if (!['P', 'R', 'N', 'D'].includes(g)) return false;
    if (g === this.gear) return true;
    if (g !== 'N' && (this.brake < 0.05 || this.kmh > 0.5)) return false;
    this.gear = g;
    this._motor = 0;
    if (g !== 'N') this.v = this.accel = 0;
    return true;
  }

  // Main loop normally calls with a 1/120 s tick. Split longer frames for
  // repeatability. Pausing/resuming the app is managed by the caller.
  step(dt, input = {}, obstacles = []) {
    if (!(dt > 0 && Number.isFinite(dt))) return;
    this.hit = false; this.contactSpeed=0; this.scrape=false;
    this.brake = unit(input.brake);
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; ++i) this._tick(dt / n, input, obstacles);
  }

  _tick(h, { gas, steer }, obs) {
    const speed = Math.abs(this.v);
    if (Number.isFinite(steer)) {
      this.wheel = toward(this.wheel, clamp(steer, -LOCK, LOCK), 13.2 * h);
    } else if (speed > 0.02) {
      // No automatic wheel snap when releasing the touch control to regrip.
      const rate = speed / (speed + 3) * Math.min(10, 0.6 + 3 * Math.abs(this.wheel));
      this.wheel = toward(this.wheel, 0, rate * h * (this.returnRate ?? 1));
    }
    this.delta = this.wheel * FRONT_LOCK / LOCK;
    this._pressure += (this.brake - this._pressure) * (1 - Math.exp(-h / 0.052));
    const dir = this.gear === 'D' ? 1 : this.gear === 'R' ? -1 : 0;
    const throttle = dir && !this.park && this.brake < 0.05 ? unit(gas) : 0;
    this._motor += (throttle - this._motor) * (1 - Math.exp(-h / (throttle ? 0.16 : 0.066)));

    // Positive in the selected direction. Creep fades at walking pace. Rolling
    // resistance, drivetrain drag and brakes can stop, never reverse, the car.
    const reverse = dir < 0;
    const creep = clamp(1 - speed / (reverse ? 1.38 : 1.8), 0, 1);
    const cap = reverse ? 5 : 27;
    const drive = dir * (0.94 * creep + this._motor * (reverse ? 2.1 : 3.8)
      / (1 + speed / 15) * clamp((cap - speed) / 2, 0, 1));
    const drag = 0.11 + 0.00064 * speed * speed +
      (dir ? 0.54 * (1 - this._motor) * clamp((speed - 1.6) / 2.8, 0, 1) : 0);
    const service = Math.max(8.25 * this._pressure, this.park ? 4.4 : 0);
    const moving = this.gear !== 'P' && !(this.park && speed < 0.01);
    const v1 = moving ? toward(this.v + drive * h, 0, h * (drag + service)) : 0;
    this.accel = (v1 - this.v) / h;

    // Kinematic steering at parking speeds. Mild understeer at road speeds,
    // dry-road friction circle limits lateral grip under hard braking.
    const ds = (this.v + v1) * 0.5 * h;
    const vv = (ds / h) ** 2;
    const limit = Math.sqrt(Math.max(0, 8.6 ** 2 - this.accel ** 2));
    const k0 = Math.tan(this.delta) / WB / (1 + (Math.max(0, speed - 3) / 29) ** 2);
    const kMax = limit / Math.max(1, vv);
    this.curvature = clamp(k0, -kMax, kMax);
    this.lateral = this.curvature * vv;
    if (ds && !this._move(ds, this.curvature, obs)) {
      this.hit = true;
      this.v = this._slid ? v1 * Math.exp(-this._drag*h) : 0;
      this.accel = this.lateral = this._motor = 0;
    } else {
      this.v = v1;
    }
  }

  _move(ds, k, obs) {
    const near = this._near, p = this._p;
    near.length = 0;
    arc(p, this, k, 0);
    const reach = RADIUS + Math.abs(ds) * (1 + MID * Math.abs(k));
    for (let i = 0; i < obs.length; ++i) {
      const o = obs[i];
      const r = reach + (o.w + o.d) * 0.5;
      if (Math.abs(o.x - p.cx) <= r && Math.abs(o.z - p.cz) <= r) {
        // If a spawn overlaps a prop, still allow the driver to back out.
        near.push(o, Math.max(1e-9, penetration(p, o) + 1e-10));
      }
    }
    let fraction = 1, obstacle;
    this._slid=false;
    if (near.length) {
      // Sample swept motion (including the outer front corner) at <= 2 cm.
      // Bisect first contact instead of bouncing or teleporting on impact.
      const blocked = f => {
        arc(p, this, k, ds * f);
        for (let i = 0; i < near.length; i += 2) {
          if (penetration(p, near[i]) > near[i + 1]) {obstacle=near[i];return true;}
        }
        return false;
      };
      const slices = Math.ceil(Math.abs(ds) * (1 + 3.42 * Math.abs(k)) / 0.02);
      for (let j = 1; j <= slices; ++j) {
        if (!blocked(j / slices)) continue;
        let lo = (j - 1) / slices, hi = j / slices;
        for (let pass = 0; pass < 16; ++pass) {
          const mid = (lo + hi) * 0.5;
          if (blocked(mid)) hi = mid; else lo = mid;
        }
        fraction = lo;
        break;
      }
    }
    arc(p, this, k, ds * fraction);
    this.x = p.x;
    this.z = p.z;
    this.yaw = p.yaw;
    this.travel += ds * fraction;
    if(fraction<1){
      const o=obstacle, a=o.yaw||0, u=Math.sin(a),v=Math.cos(a)
      const dx=o.x-p.cx,dz=o.z-p.cz
      // Closest point on the contacted box, in vehicle coordinates.
      const tx=clamp(dx*v-dz*u,-o.w/2,o.w/2),tz=clamp(dx*u+dz*v,-o.d/2,o.d/2)
      const x=dx-v*tx-u*tz,z=dz+u*tx-v*tz
      const across=x*p.cs-z*p.sn, forward=-x*p.sn-z*p.cs
      const side=Math.abs(across)<.34?'':across>0?'右':'左'
      const contactEnd=Math.abs(forward)>=1.65 || (Math.max(o.w,o.d)>4 && Math.abs(forward)>.05)
      const label=contactEnd?side+(forward>0?'前':'后')+(side?'角':'部'):(side||'车')+'侧'
      const speed=Math.abs(this.v)
      if(speed>=this.contactSpeed){this.contactSpeed=speed;this.contactSide=label}
      // Resolve a glancing contact along a static face. Keep swept checks for
      // the projected displacement too, including at inside corners.
      const len=Math.hypot(x,z),nx=x/len,nz=z/len
      const dot=-p.sn*nx-p.cs*nz
      const incidence=Math.abs(dot)
      if(!o.kind && len>.75 && incidence<.82){
        // Retain tangential speed on shallow contact. Increase friction progressively
        // as the approach becomes more direct, including on short curb segments.
        this._drag=.78+11*incidence*incidence
        const rest=ds*(1-fraction)*(.99-.32*incidence)
        const sx=(-p.sn-dot*nx)*rest,sz=(-p.cs-dot*nz)*rest
        const count=Math.max(1,Math.ceil(Math.abs(rest)/.018))
        for(let j=1;j<=count;j++){
          p.cx+=sx/count;p.cz+=sz/count
          let clear=true
          for(let i=0;i<near.length;i+=2)if(penetration(p,near[i])>near[i+1]+1e-9){clear=false;break}
          if(!clear)break
          this.x+=sx/count;this.z+=sz/count
          this.travel+=rest*(1-dot*dot)/count
          this._slid=true
        }
      }
      if(this._slid && incidence>.015 && Math.max(o.w,o.d)>1.2){
        // Ease the nose parallel to a wall, rotating around the body centre.
        // A second contact (e.g. a boxed-in rear corner) vetoes that motion.
        const yaw=this.yaw+clamp(dot*Math.sign(across),-.45,.45)*Math.abs(ds)*.65
        const sn=Math.sin(yaw),cs=Math.cos(yaw)
        const pose={sn,cs,cx:this.x-MID*p.sn,cz:this.z-MID*p.cs}
        let safe=true
        for(let i=0;i<near.length;i+=2)if(penetration(pose,near[i])>near[i+1]){safe=false;break}
        if(safe){this.yaw=yaw;this.x=pose.cx+MID*sn;this.z=pose.cz+MID*cs}
      }
      if(speed>=this.contactSpeed)this.scrape=this._slid
    }
    return fraction === 1;
  }
}
