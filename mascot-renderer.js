(() => {
  'use strict';
  const outline=window.mascotOutline;
  function rotation(x,y,z) {
    const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
    return [e*c,f*c,-d,e*d*b-f*a,f*d*b+e*a,c*b,e*d*a+f*b,f*d*a-e*b,c*a];
  }
  function geometry() {
    const vertices=[], indices=[];
    function ring(scale,z,face,bevel,material) {
      const start=vertices.length/9;
      outline.forEach(([x,y],i)=>{
        const prev=outline[(i+outline.length-1)%outline.length],next=outline[(i+1)%outline.length];
        const ex=next[1]-prev[1],ey=prev[0]-next[0],len=Math.hypot(ex,ey)||1;
        const nx=ex/len*bevel,ny=ey/len*bevel;
        vertices.push(x*scale,y*scale,z,nx,ny,face,(1+x*scale)/2,(1+y*scale)/2,material);
      });
      return start;
    }
    function join(a,b) {
      for (let i=0;i<outline.length;i++) {
        const j=(i+1)%outline.length;
        indices.push(a+i,b+i,b+j,a+i,b+j,a+j);
      }
    }
    for (const sign of [-1,1]) {
      const center=vertices.length/9;
      vertices.push(0,0,.20*sign,0,0,sign,.5,.5,0);
      const mid=ring(.56,.183*sign,sign,.06,0),face=ring(.968,.145*sign,sign,.13,0);
      for(let i=0;i<outline.length;i++) indices.push(center,mid+i,mid+(i+1)%outline.length);
      join(mid,face);
      const lip=ring(.968,.145*sign,.88*sign,.4,1);
      const bevel=ring(.994,.111*sign,.46*sign,.9,1);
      const edge=ring(1,.073*sign,.07*sign,1,1);
      join(lip,bevel);join(bevel,edge);
    }
    join(ring(1,-.073,-.03,1,2),ring(1,.073,.03,1,2));
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
  }
  function gpu(canvas, print) {
    if(location.protocol==='file:') return null;
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'low-power'});
    if(!gl) return null;
    const program=gl.createProgram();
    const vs=`
      attribute vec3 position, normal;
      attribute vec2 uv;
      attribute float part;
      uniform mat3 rotation;
      uniform vec2 center, scale;
      uniform float layer;
      varying vec3 N;
      varying vec2 tex;
      varying float surface;
      void main(){
        vec3 p=rotation*position; N=rotation*normal; tex=uv; surface=part;
        gl_Position=vec4(center+p.xy*scale, -layer*.65-p.z*.045,1.);
      }`;
    const fs=`
      precision mediump float;
      uniform sampler2D ink;
      varying vec3 N;
      varying vec2 tex;
      varying float surface;
      void main(){
        vec3 n=normalize(N), l=normalize(vec3(-.38,.68,1.));
        vec3 albedo=surface<.5 ? texture2D(ink,tex).rgb : (surface<1.5 ? vec3(1.,.945,.78) : vec3(.87,.64,.20));
        float light=.62+.38*max(0.,dot(n,l));
        float shine=pow(max(0.,dot(reflect(-l,n),vec3(0.,0.,1.))),23.);
        gl_FragColor=vec4(albedo*light+vec3(shine*(surface<.5?.14:.44)),1.);
      }`;
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return null;
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const shape=geometry();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,shape.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,shape.indices,gl.STATIC_DRAW);
    for(const [name,count,offset] of [['position',3,0],['normal',3,12],['uv',2,24],['part',1,32]]) {
      const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,count,gl.FLOAT,false,36,offset);
    }
    const textures=new WeakMap();
    function bindTexture(source, update) {
      const existing=textures.get(source);
      const texture=existing || gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      if (!existing) {
        textures.set(source, texture);
        for (const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      }
      if (!existing || update) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      }
    }
    gl.enable(gl.DEPTH_TEST);
    const uniforms={};
    for(const name of ['rotation','center','scale','layer']) uniforms[name]=gl.getUniformLocation(program,name);
    return (bodies,width,height)=>{
      gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const b of bodies) {
        bindTexture(b.texture || print,b.textureDirty);
        b.textureDirty=false;
        gl.uniformMatrix3fv(uniforms.rotation,false,b.matrix);
        gl.uniform2f(uniforms.center,2*b.x/width-1,1-2*b.y/height);
        gl.uniform2f(uniforms.scale,2*b.r/width,2*b.r/height);
        gl.uniform1f(uniforms.layer,b.depth);
        gl.drawElements(gl.TRIANGLES,shape.indices.length,gl.UNSIGNED_SHORT,0);
      }
    };
  }
  function software(canvas, print) {
    const ctx=canvas.getContext('2d');
    if (!ctx) return null;
    const path=new Path2D();
    outline.forEach(([x,y],i)=>i ? path.lineTo(x,-y) : path.moveTo(x,-y));path.closePath();
    return (bodies,width,height,dpr)=>{
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
      for(const b of bodies) {
        const r=b.r,m=b.matrix,sign=m[8]>=0?1:-1;
        for(let i=0;i<=10;i++) {
          const z=(i/10-.5)*.30*sign;
          ctx.setTransform(dpr*r*m[0],-dpr*r*m[1],-dpr*r*m[3],dpr*r*m[4],dpr*(b.x+r*m[6]*z),dpr*(b.y-r*m[7]*z));
          ctx.fillStyle=i<2?'#a5803b':i<8?'#dba93d':'#fff0c8';ctx.fill(path);
          if(i===10) {
            ctx.save();
            ctx.clip(path);
            ctx.drawImage(b.texture || print,-.97,-.97,1.94,1.94);
            ctx.restore();
          }
        }
      }
    };
  }
  function create(canvas, print) {
    let paint;
    let width=1,height=1,dpr=1;
    let lastBodies=[];

    function resize(w,h,ratio) {
      width=w;height=h;dpr=ratio;
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    }

    function fallback() {
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas=replacement;
      paint=software(canvas,print);
      resize(width,height,dpr);
      paint?.(lastBodies,width,height,dpr);
    }

    try { paint=gpu(canvas,print); } catch { paint=null; }
    if (!paint) fallback();
    else canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      fallback();
    },{once:true});

    if (!paint) return null;
    return {
      resize,
      draw(bodies) {
        lastBodies=bodies;
        paint?.(bodies,width,height,dpr);
      }
    };
  }

  window.InfernoMascot={rotation,create};
})();
