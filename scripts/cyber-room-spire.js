/* Shibuya East · linked office shafts with a shared sky lobby. */
(function () {
  'use strict';
  window.CyberRoomParts.spire = function ({ T, scene, skyGlass, addInstanced }) {
    const root = new T.Group();
    root.name = 'Shibuya East';
    root.position.set(14, 0, -46);
    root.rotation.y = -.53;
    scene.add(root);
    const frame = [], lamps = [], colours = [], walls = [], uv = [], tints = [];
    const m = new T.Object3D();
    function beam(x, y, z, w, h, d, color, angle = 0) {
      m.position.set(x, y, z);
      m.rotation.y = angle;
      m.scale.set(w,h,d);
      m.updateMatrix();
      (color ? lamps : frame).push(m.matrix.clone());
      if (color) colours.push(color);
    }
    const ice = [0.14,1.57,2.85], pale = [.54,1.18,1.8], ruby = [4,.018,.04];
    function shaft(x,z,w,d,bottom,top,style) {
      const W=w/2, D=d/2, c=Math.min(.14,W*.18);
      const corners=[[-W+c,D],[W-c,D],[W,D-c],[W,-D+c],[W-c,-D],[-W+c,-D],[-W,-D+c],[-W,D-c]];
      const height = top-bottom, mid = (bottom+top)/2;
      for(let i=0;i<8;i++){
        const a=corners[i], b=corners[(i+1)%8], dx=b[0]-a[0], dz=b[1]-a[1];
        const span=Math.hypot(dx,dz);
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
          walls.push(x+a[0]+dx*u,bottom+v*height,z+a[1]+dz*u);
          uv.push(style*.18+u*span/5.8,(bottom+v*height)/5.5+style*.27);
          const f=(i%2?.35:i===0?1.12:.6)*(.55+.45*v);
          tints.push(f*.6,f*.85,f*1.14);
        }
        if(i%2) continue;
        const angle=-Math.atan2(dz,dx);
        for(let y=top-.14;y>Math.max(-9,bottom);y-=1.34){
          beam(x+a[0]+dx*.5,y,z+a[1]+dz*.5,span,.036,.046,null,angle);
        }
        for(let j=0;j<=Math.ceil(span/.28);j++){
          const u=j/Math.ceil(span/.28);
          beam(x+a[0]+dx*u,mid,z+a[1]+dz*u,.032,height,.034);
        }
        const length=height*(.46+.1*((i+style)%5));
        beam(x+a[0],top-length/2,z+a[1],.052,length,.052,ice);
        beam(x+b[0],mid,z+b[1],.04,height,.04,pale);
        if(i===0) for(let j=0;j<2;j++){
          const y=top-.34-j*.22;
          beam(x,y,z+D+.012,span,.054,.04,j?pale:ice);
        }
      }
      beam(x,top+.025,z,w,.05,d);
      beam(x,top+.14,z,w*.73,.27,d*.68);
      beam(x-W+c,top+.16,z+D-c,.033,.3,.033);
      beam(x-W+c,top+.34,z+D-c,.091,.089,.091,ruby);
    }
    shaft(0,0,6.7,4.6,-31,-1,0);
    shaft(-2.06,.54,1.8,2.72,-1,4.65,1);
    shaft(2.26,-.18,1.36,2.4,-1,6.7,2);
    shaft(-.04,-.26,2.58,2.25,-1,10.9,3);
    shaft(-1.42,-.72,1.1,1.74,1,8.1,4);
    shaft(.94,1.04,1.12,1.36,-1,7.95,2);
    shaft(-.67,1.2,1.35,1.77,-1,5.58,1);
    shaft(-.4,-.26,1.48,1.55,10.9,13.72,4);
    shaft(.63,-.24,.65,1.25,10.9,12.28,3);
    shaft(-.17,-.34,.72,.84,13.72,15.84,5);
    for(const [x,z,y,h] of [[-.18,-.34,15.84,2.4],[-.92,-.3,13.72,1.52],[.78,0,12.28,1.88]]){
      beam(x,y+h/2,z,.055,h,.055,ice);
      beam(x,y+h,z,.105,.12,.105,ruby);
    }
    // Cantilevered station concourse, projecting past both wings.
    for(const y of [-.75,.18]){
      beam(0,y,0,8.24,.13,5.27);
      beam(0,y,2.65,8.26,.053,.064,ice);
      for(const s of [-1,1])beam(4.14*s,y,0,.044,.05,5.32,pale);
    }
    for(let i=-19;i<=19;i++){
      beam(i*.21,-.28,2.48,.04,.84,.16);
      if(i%4)beam(i*.21+.11,-.23,2.4,.16,.34,.1,[.78,.63,.36]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(walls,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    root.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:skyGlass,vertexColors:true})));
    const box=new T.BoxGeometry();
    addInstanced(root,box,new T.MeshBasicMaterial({color:0x132537}),frame,{receive:false});
    const lights=addInstanced(root,box,new T.MeshBasicMaterial({fog:false}),lamps,{receive:false});
    colours.forEach((v,i)=>lights.setColorAt(i,new T.Color(...v)));
  };
})();
