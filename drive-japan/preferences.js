// Migrate once. A later explicit choice of slide mode must survive reloads.
export function steeringMode(saved){
 return saved?.steeringVersion===1 && typeof saved.spin==='boolean' ? saved.spin : true
}

export function steeringGain(saved){
 const value=saved?.gain
 return !Number.isFinite(value)||value<10||value>150||(!saved.gainVersion&&value===45)?100:value
}
