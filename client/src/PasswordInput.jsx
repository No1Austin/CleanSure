import {useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
export default function PasswordInput(props){
 const [visible,setVisible]=useState(false);
 return <span style={{position:'relative',display:'block',width:'100%'}}><input {...props} type={visible?'text':'password'} style={{...props.style,width:'100%',boxSizing:'border-box',paddingRight:48}}/><button type="button" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} onClick={()=>setVisible(v=>!v)} style={{position:'absolute',right:4,top:'50%',transform:'translateY(-50%)',width:40,height:40,minHeight:0,padding:0,margin:0,display:'grid',placeItems:'center',background:'transparent',border:0,color:'#52675e',cursor:'pointer',boxShadow:'none'}}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></span>;
}
