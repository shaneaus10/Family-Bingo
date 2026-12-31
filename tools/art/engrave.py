"""Turn a flat silhouette (dark on transparent) into pen-and-ink: wobbly outline + curved hatching lit from upper left."""
import numpy as np, hashlib
from PIL import Image
from scipy import ndimage as nd
N=640
def noise(rng,s): 
    z=nd.gaussian_filter(rng.standard_normal((N,N)),s); return z/z.std()
def engrave(alpha,name,dark=0.0,density=1.0,solid=False,ang=None):
    """alpha: float NxN 0..1 coverage of the silhouette"""
    rng=np.random.default_rng(int(hashlib.md5(name.encode()).hexdigest()[:8],16))
    yy,xx=np.mgrid[0:N,0:N].astype(float)
    a=nd.map_coordinates(alpha,[yy+noise(rng,14)*2.2+noise(rng,5)*.7,xx+noise(rng,14)*2.2+noise(rng,5)*.7],order=1)
    sd=nd.distance_transform_edt(a>.5)-nd.distance_transform_edt(a<=.5)
    D=np.maximum(sd,0)
    if solid: return np.clip(sd+.5,0,1)
    h=nd.gaussian_filter(np.minimum(D,46)**.75,5)
    gy,gx=np.gradient(h); lum=(-gx*.6-gy*.8)*1.9+.5+noise(rng,30)*.05     # + = lit... up-left light
    lum=1-lum if False else np.clip(.5+(gx*.62+gy*.78)*1.6,0,1)
    tone=np.clip(1.02-lum*1.15+dark+noise(rng,22)*.05,0,1)
    th=np.deg2rad(ang if ang is not None else 52)
    per=9.0/density
    ph=(xx*np.cos(th)+yy*np.sin(th))/per+h*.16+noise(rng,40)*.35
    tri=np.abs((ph%1)-.5)*2                       # 0 at line centre
    wid=np.clip((tone-.30)*1.25,0,1)*(1+noise(rng,6)*.10)
    hat=np.clip((wid-tri)*per/2+.0,0,1)
    ph2=(xx*np.cos(th+1.15)+yy*np.sin(th+1.15))/per-h*.12
    tri2=np.abs((ph2%1)-.5)*2; wid2=np.clip((tone-.72)*1.7,0,1)
    hat=np.maximum(hat,np.clip((wid2-tri2)*per/2,0,1))
    w=4.6+2.4*(tone-.4)+noise(rng,18)*.6
    line=np.clip(w-np.abs(sd-w/2)*2,0,1)*(sd>-1)
    return np.clip(np.maximum(line,hat*(sd>0)),0,1)
def save(z,path,size=420):
    ys,xs=np.where(z>.2); p=3
    z=z[max(0,ys.min()-p):ys.max()+p,max(0,xs.min()-p):xs.max()+p]
    o=np.zeros(z.shape+(4,),'uint8'); o[...,:3]=26; o[...,3]=(z*255)
    im=Image.fromarray(o); im.thumbnail((size,size),Image.LANCZOS); im.save(path)
def draw(rgba,name):
    """Ink a grey-toned line drawing: black → line, greys → hatching."""
    rng=np.random.default_rng(int(hashlib.md5(name.encode()).hexdigest()[:8],16))
    a=rgba[...,3]/255.; g=rgba[...,0]/255.; t=(1-g)*a                       # darkness
    yy,xx=np.mgrid[0:N,0:N].astype(float)
    q=[yy+noise(rng,12)*2.0+noise(rng,4)*.6,xx+noise(rng,12)*2.0+noise(rng,4)*.6]
    t=nd.map_coordinates(t,q,order=1)
    ink=np.clip((t-.72)/.16,0,1)
    fill=(t>.12)&(t<.72)
    tone=nd.maximum_filter(np.where(ink>.2,0,t),1)
    # soft lighting inside each toned region so hatching fades toward the upper left
    reg=nd.binary_opening(fill,iterations=2); d=nd.distance_transform_edt(reg); h=nd.gaussian_filter(np.minimum(d,40)**.75,5)
    gy,gx=np.gradient(h); sh=-(gx*.62+gy*.78)*1.1
    tone=np.clip(tone*1.05+sh*.55+noise(rng,24)*.05-.06,0,1)*reg
    per=9.; out=ink
    for ang,off,gain in((52,.10,1.15),(118,.42,1.5)):
        th=np.deg2rad(ang); ph=(xx*np.cos(th)+yy*np.sin(th))/per+h*.10+noise(rng,40)*.3
        tri=np.abs((ph%1)-.5)*2; out=np.maximum(out,np.clip((np.clip((tone-off)*gain,0,1)-tri)*per/2,0,1)*reg)
    return out
