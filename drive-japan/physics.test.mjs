import {Car, dimensions as dim} from './physics.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const close = (a,b,tol=1e-8) => assert.ok(Math.abs(a-b)<tol, [a,b].join(' ≠ '));
function start(gear='D', yaw=0) {
  const c=new Car();
  c.reset(0,0,yaw);
  c.step(.25,{brake:1});
  assert.equal(c.shift(gear),true);
  return c;
}

test('Interlocks, neutral, parking brake, and reset',()=>{
  const c=new Car();
  c.step(.5,{gas:1});
  assert.equal(c.v,0);
  assert.ok(!c.shift('R')&&!c.shift('B'));
  c.step(.15,{brake:1});
  assert.ok(c.shift('D'));
  c.park=true;
  c.step(2,{gas:1});
  assert.equal(c.travel,0);
  c.park=false;
  c.step(2,{gas:1});
  c.step(.1,{brake:1});
  assert.ok(!c.shift('R')&&!c.shift('P')&&c.shift('N'));
  c.step(2,{brake:1});
  assert.equal(c.v,0);
  assert.ok(c.shift('P'));
  c.reset(1,2,3);
  assert.deepEqual([c.x,c.z,c.yaw,c.gear,c.hit,c.wheel,c.travel],[1,2,3,'P',false,0,0]);
});
test('Walking-pace creep, service brake holds and no backwards drift',()=>{
  for(const g of ['D','R']){
    const c=start(g);
    c.step(15);
    assert.ok(c.kmh>4 && c.kmh<6);
    assert.ok((g==='D'?1:-1)*c.v>0);
    close(c.z,-c.travel);
    c.step(3,{brake:.25});
    assert.equal(c.v,0);
    const pos=c.z;
    c.step(1.5,{brake:.25});
    close(c.z,pos);
  }
});
test('Low speed bicycle arc, wheel angles and full lock in both directions',()=>{
  for(const g of ['D','R']) for(const s of [-1,1]){
    const c=start(g), steer=s*c.maxWheel;
    c.step(1,{brake:1,steer});
    c.step(.5,{brake:1,steer:null});
    close(c.wheel,steer);
    const a=c.frontAngles;
    close(dim.wheelbase/Math.tan(a.left)-dim.wheelbase/Math.tan(a.right),dim.track);
    c.step(6,{steer});
    const heading=-s*c.travel/3.8;
    close(c.yaw,heading);
    close(c.x,s*3.8*(1-Math.cos(heading)));
    close(c.z,s*3.8*Math.sin(heading));
    c.step(.5,{steer:null});
    assert.ok(Math.abs(c.wheel)<c.maxWheel);
  }
});
test('Outer front corner and rear overhang initially swing in opposite directions',()=>{
  const c=start('R');
  c.step(1,{steer:c.maxWheel,brake:1});
  c.step(1.5,{steer:c.maxWheel});
  assert.ok(c.x-dim.front*Math.sin(c.yaw)<0 && c.x+dim.rear*Math.sin(c.yaw)>0);
});
test('Rear axle motion at 90° yaw',()=>{
  const c=start('D', Math.PI/2);
  c.step(2,{gas:.5});
  assert.ok(c.x<0);
  close(c.z,0);
});
test('30 km/h braking distance within simulator tuning range and faster than coasting',()=>{
  const c=start();
  c.step(.5,{});
  c.v=30/3.6;
  const before=c.travel;
  c.step(3,{brake:1});
  assert.equal(c.v,0);
  assert.ok(c.travel-before>3.5 && c.travel-before<5);
  c.v=30/3.6;
  c.step(3,{});
  assert.ok(c.kmh>20);
});
test('Dry road grip bounds lateral acceleration even at maximum steering',()=>{
  const c=start();
  c.step(14,{gas:1});
  assert.ok(c.kmh>75);
  for(let i=0;i<200;++i){
    c.step(1/120,{gas:1,steer:c.maxWheel});
    assert.ok(Math.hypot(c.accel,c.lateral)<=8.6001);
  }
});
test('No tunnelling through a thin wall, stop at bumper, release in reverse',()=>{
  const c=start(), wall=[{x:0,z:-12,w:4,d:.01}];
  c.step(1,{});
  c.v=26;
  c.step(1,{gas:1},wall);
  assert.equal(c.hit,true);
  close(c.z,-12+.005+dim.front,1e-5);
  assert.equal(c.v,0);
  c.step(.2,{brake:1},wall);
  assert.ok(c.shift('R'));
  c.step(1,{},wall);
  assert.equal(c.hit,false);
  assert.ok(c.z>-8.6);
});
test('Oriented wall at 45°, reverse with rotated vehicle; narrow gap accepts body width',()=>{
  const a=Math.PI/4,c=start('R',a);
  c.step(6,{gas:.5},[{x:4*Math.sin(a),z:4*Math.cos(a),w:5,d:.2,yaw:a}]);
  assert.ok(c.hit);
  close(-c.travel,4-.1-dim.rear,1e-5);
  c.reset();
  c.step(.2,{brake:1});c.shift('D');
  c.step(6,{gas:.5},[-1,1].map(s=>({x:s*.96,z:-5,w:.2,d:20})));
  assert.ok(!c.hit && c.travel>10);
});
test('Frame splitting at 30 and 120 Hz yields the same result',()=>{
  const run=hz=>{
    const c=start();
    for(let i=0;i<hz*6;++i)c.step(1/hz,{gas:.5,steer:3});
    return c;
  };
  const a=run(30),b=run(120);
  for(const k of ['x','z','v','yaw','wheel','travel'])close(a[k],b[k]);
});
