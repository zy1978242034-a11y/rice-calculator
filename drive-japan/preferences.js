// Migrate once. A later explicit choice of slide mode must survive reloads.
export function steeringMode(saved){
 return saved?.steeringVersion===1 && typeof saved.spin==='boolean' ? saved.spin : true
}
