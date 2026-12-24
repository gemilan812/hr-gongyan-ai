import {useRef,useState} from 'react'
import {ScanText,ImagePlus,LoaderCircle} from 'lucide-react'
import {Modal} from './ui.tsx'
import {post} from './io.ts'
import {kinds,versions,type Version} from './records.ts'

export function Trace({item,name}:{item:{text:string,history?:Version[],original?:string},name:string}){
  const rows=versions(item)
  return <div className="trace">{rows.map(({text,kind},i)=><div key={i}>
    <b>{name} · {kinds[kind]}{i===rows.length-1?' · 发表稿':''}</b><p>{text}</p>
  </div>)}</div>
}

async function prepare(file:File){
  if(!file.type.startsWith('image/')||file.type.includes('svg')||file.size>24*1024*1024)throw Error('请选用 24 MB 以内的照片或截图')
  const img=await createImageBitmap(file).catch(()=>{throw Error('无法读取此图片，请尝试 JPEG 或 PNG 格式')})
  const cv=document.createElement('canvas')
  try{
    const scale=Math.min(1,2300/Math.max(img.width,img.height))
    cv.width=Math.max(1,Math.round(img.width*scale));cv.height=Math.max(1,Math.round(img.height*scale))
    const ctx=cv.getContext('2d')!
    ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height)
    ctx.drawImage(img,0,0,cv.width,cv.height)
    for(const quality of [.92,.8,.65]){
      const data=cv.toDataURL('image/jpeg',quality).split(',')[1]
      if(data&&data.length<=5600000)return data
    }
    throw Error('图片过大，请裁剪到文字区域再试')
  }finally{img.close()}
}

export function PhotoInput({name,token,step,disabled,requireName,apply,available}:{name?:string,token?:string,step:number,disabled?:boolean,requireName?:()=>void,apply:(s:string)=>void,available:number}){
  const [open,toggle]=useState(false),[reading,wait]=useState(false),[message,alert]=useState(''),[text,set]=useState('')
  const seq=useRef(0),file=useRef<HTMLInputElement>(null)
  function close(){seq.current++;toggle(false);wait(false);alert('');set('')}
  async function load(f:File){
    const id=++seq.current
    wait(true);alert('');set('')
    try{
      const result=await post('recognize',{image:await prepare(f),step,token})
      if(seq.current===id)set(result.text)
    }catch(e){if(seq.current===id)alert((e as Error).message)}
    finally{if(seq.current===id)wait(false)}
  }
  return <><button className="tool" disabled={disabled} title="从照片或截图提取文字" onClick={()=>name?toggle(true):requireName?.()}><ScanText/>识图</button>
    {open&&<Modal title={'图片识别 · '+name} close={close}>
      <div onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();void load(f)}}}>
        <p className="hint">可拍摄白板、便利贴或选择截图。图片仅在会场电脑上识别，不保存图片。请先遮挡敏感信息。</p>
        <input ref={file} hidden type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);e.target.value=''}}/>
        <button autoFocus className="photo-pick" disabled={reading} onClick={()=>file.current?.click()}>{reading?<><LoaderCircle/>正在识别文字…</>:<><ImagePlus/>拍照或选择图片，也可在此粘贴</>}</button>
        {message&&<p className="error">{message}</p>}
        {text!==''&&<label>核对文字，尤其是手写内容、数字和单位<textarea rows={9} value={text} onChange={e=>set(e.target.value)}/></label>}
        <p className="hint">仅将核对后的文字追加到 {name} 的草稿。{text.length>available?'请精简到 '+available+' 字以内。':'点击发送前仍可编辑。'}</p>
        <footer><button className="outline" onClick={close}>取消</button><button className="primary" disabled={!text.trim()||text.length>available||reading} onClick={()=>{apply(text.trim());close()}}>加入我的草稿</button></footer>
      </div>
    </Modal>}
  </>
}
