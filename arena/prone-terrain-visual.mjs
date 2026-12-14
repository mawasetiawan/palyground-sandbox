// Render-only terrain alignment. No physics or authored model transforms are changed.
// Use the same cell diagonal and decimeter heights as GIS collision/heightAt.
export function proneTerrainSurface(g,x,z){
 if(!g||!Number.isFinite(x)||!Number.isFinite(z)||!(g.n>=2)||!(g.size>0)||Math.abs(x)>g.size/2||Math.abs(z)>g.size/2)return null;
 const n=g.n,step=g.size/(n-1),u=(x+g.size/2)/step,v=(z+g.size/2)/step,i=Math.max(0,Math.min(n-2,Math.floor(u))),j=Math.max(0,Math.min(n-2,Math.floor(v))),a=Math.max(0,Math.min(1,u-i)),b=Math.max(0,Math.min(1,v-j)),k=j*n+i,H=g.heights,A=H[k]/10,B=H[k+1]/10,C=H[k+n]/10,D=H[k+n+1]/10;
 if(![A,B,C,D].every(Number.isFinite))return null;
 const first=a+b<=1,dx=(first?B-A:D-C)/step,dz=(first?C-A:D-B)/step,y=first?A+a*(B-A)+b*(C-A):D+(1-a)*(C-D)+(1-b)*(B-D),length=Math.hypot(dx,1,dz);
 return {y,nx:-dx/length,ny:1/length,nz:-dz/length}
}
export function proneTerrainTarget(g,p,radius,rendered,yaw){
 if(!p?.prone||p.hp<=0||p.grounded!==true||p.flying||p.possession||!(radius>0)||!Number.isFinite(p.y)||!Number.isFinite(yaw))return null;
 const support=proneTerrainSurface(g,p.x,p.z);
 if(!support||support.ny<=.55)return null;
 // Upright capsule base is above a sloping plane by r*(sec(theta)-1).
 // Require the host pose to be near terrain, not on an elevated roof/platform.
 const clearance=radius*(1/support.ny-1),tolerance=.025+radius*.15;
 if(Math.abs(p.y-support.y-clearance)>tolerance)return null;
 const surface=proneTerrainSurface(g,rendered.x,rendered.z);
 if(!surface||surface.ny<=.55||!Number.isFinite(rendered.y))return null;
 const maxOffset=radius*(1/.55-1)+tolerance;
 if(Math.abs(surface.y-rendered.y)>maxOffset)return null;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return {normal:[c*surface.nx-s*surface.nz,surface.ny,s*surface.nx+c*surface.nz],offset:surface.y-rendered.y}
}
export function proneVisualGain(dt){return 1-Math.exp(-12*Math.max(0,Math.min(.1,dt||0)))}
