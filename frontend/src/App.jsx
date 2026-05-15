import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:5000'

function App() {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(localStorage.getItem('token') || '')
  const [page, setPage] = useState('home')
  const [designs, setDesigns] = useState([])
  const [activeDesign, setActiveDesign] = useState(null)
  const [steps, setSteps] = useState([])
  const [comments, setComments] = useState([])
  const [preview, setPreview] = useState("")

  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => {
    if (token) {
      const u = JSON.parse(localStorage.getItem('user') || 'null')
      setUser(u)
    }
    fetchDesigns()
  }, [])

  async function fetchDesigns() {
    const res = await axios.get(`${API}/designs`)
    setDesigns(res.data)
  }
  const handleImageChange = (event) => {

  const file = event.target.files[0]

  if (file) {

    const reader = new FileReader()

    reader.onload = (e) => {
      setPreview(e.target.result)
    }

    reader.readAsDataURL(file)
  }
}

  async function fetchDesignDetail(id) {
    const [d, s, c] = await Promise.all([
      axios.get(`${API}/designs/${id}`),
      axios.get(`${API}/designs/${id}/steps`),
      axios.get(`${API}/designs/${id}/comments`)
    ])
    setActiveDesign(d.data)
    setSteps(s.data)
    setComments(c.data)
    setPage('viewer')
  }

  function logout() {
    localStorage.clear()
    setUser(null); setToken(''); setPage('home')
  }

  if (!user) return <AuthPage API={API} setUser={setUser} setToken={setToken} />

  return (
    <div style={{fontFamily:'sans-serif', minHeight:'100vh', background:'#f5f5f5'}}>
      <nav style={{background:'#1a1a2e', color:'white', padding:'12px 24px', display:'flex', alignItems:'center', gap:16}}>
        <b style={{marginRight:'auto', cursor:'pointer'}} onClick={()=>setPage('home')}>🔧 ALS</b>
        <button onClick={()=>setPage('home')} style={navBtn}>Gallery</button>
        {user.role==='designer' && <button onClick={()=>setPage('post')} style={navBtn}>+ Post Design</button>}
        <span style={{fontSize:13}}>{user.name} ({user.role})</span>
        <button onClick={logout} style={navBtn}>Logout</button>
      </nav>
      <input
  type="file"
  accept="image/*"
  onChange={handleImageChange}
/>

{preview && (
  <img src={preview} width="300" />
)}

      {page==='home' && <GalleryPage designs={designs} onView={fetchDesignDetail} user={user} />}
      {page==='post' && <PostDesignPage API={API} headers={headers} user={user} onDone={()=>{fetchDesigns();setPage('home')}} />}
      {page==='viewer' && activeDesign && (
        <ViewerPage design={activeDesign} steps={steps} comments={comments}
          API={API} headers={headers} user={user}
          onBack={()=>setPage('home')}
          onComment={c=>setComments(p=>[c,...p])}
        />
      )}
    </div>
  )
}

const navBtn = {background:'transparent',color:'white',border:'1px solid rgba(255,255,255,0.3)',borderRadius:6,padding:'6px 14px',cursor:'pointer'}

function AuthPage({API, setUser, setToken}) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('learner')
  const [error, setError] = useState('')

  async function submit() {
    try {
      const url = mode==='login' ? `${API}/auth/login` : `${API}/auth/register`
      const body = mode==='login' ? {email,password} : {name,email,password,role}
      const res = await axios.post(url, body)
      localStorage.setItem('token', res.data.token)
      localStorage.setItem('user', JSON.stringify(res.data.user))
      setToken(res.data.token)
      setUser(res.data.user)
    } catch(e) {
      setError(e.response?.data?.error || 'Error occurred')
    }
  }

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#1a1a2e'}}>
      <div style={{background:'white',padding:32,borderRadius:12,width:360}}>
        <h2 style={{textAlign:'center',marginBottom:20}}>🔧 AutoCAD Learn & Share</h2>
        <div style={{display:'flex',marginBottom:20,gap:8}}>
          {['login','register'].map(m=>(
            <button key={m} onClick={()=>setMode(m)} style={{flex:1,padding:'8px',background:mode===m?'#1a1a2e':'#eee',color:mode===m?'white':'black',border:'none',borderRadius:6,cursor:'pointer',textTransform:'capitalize'}}>{m}</button>
          ))}
        </div>
        {mode==='register' && <>
          <input placeholder="Full Name" value={name} onChange={e=>setName(e.target.value)} style={inp} />
          <select value={role} onChange={e=>setRole(e.target.value)} style={inp}>
            <option value="learner">Learner</option>
            <option value="designer">CAD Designer</option>
          </select>
        </>}
        <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} style={inp} />
        <input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} style={inp} />
        {error && <p style={{color:'red',fontSize:12}}>{error}</p>}
        <button onClick={submit} style={{width:'100%',padding:'10px',background:'#1a1a2e',color:'white',border:'none',borderRadius:6,cursor:'pointer',marginTop:8}}>
          {mode==='login'?'Sign In':'Register'}
        </button>
      </div>
    </div>
  )
}

const inp = {width:'100%',padding:'10px',marginBottom:12,border:'1px solid #ddd',borderRadius:6,boxSizing:'border-box',fontSize:14}

function GalleryPage({designs, onView, user}) {
  const [search, setSearch] = useState('')
  const [filterSub, setFilterSub] = useState('')
  const [filterDiff, setFilterDiff] = useState('')

  const filtered = designs.filter(d=>{
    if(search && !d.title.toLowerCase().includes(search.toLowerCase())) return false
    if(filterSub && d.subsystem!==filterSub) return false
    if(filterDiff && d.difficulty!==filterDiff) return false
    return true
  })

  return (
    <div style={{maxWidth:1100,margin:'0 auto',padding:24}}>
      <h2>Automobile CAD Gallery</h2>
      <div style={{display:'flex',gap:10,marginBottom:20,flexWrap:'wrap'}}>
        <input placeholder="Search designs..." value={search} onChange={e=>setSearch(e.target.value)} style={{...inp,width:200,marginBottom:0}} />
        <select value={filterSub} onChange={e=>setFilterSub(e.target.value)} style={{...inp,width:160,marginBottom:0}}>
          <option value="">All Subsystems</option>
          {['Engine','Braking','Suspension','Steering','Chassis/Body','Transmission','Drivetrain'].map(s=><option key={s}>{s}</option>)}
        </select>
        <select value={filterDiff} onChange={e=>setFilterDiff(e.target.value)} style={{...inp,width:140,marginBottom:0}}>
          <option value="">All Levels</option>
          {['Beginner','Intermediate','Advanced'].map(d=><option key={d}>{d}</option>)}
        </select>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:20}}>
        {filtered.map(d=>(
          <div key={d._id} onClick={()=>onView(d._id)} style={{background:'white',borderRadius:12,padding:20,cursor:'pointer',boxShadow:'0 2px 8px rgba(0,0,0,0.08)',border:'2px solid transparent',transition:'all .2s'}}
            onMouseEnter={e=>e.currentTarget.style.borderColor='#1a1a2e'}
            onMouseLeave={e=>e.currentTarget.style.borderColor='transparent'}>
            <div style={{fontSize:40,textAlign:'center',marginBottom:12}}>⚙️</div>
            <h3 style={{margin:'0 0 8px'}}>{d.title}</h3>
            <p style={{color:'#666',fontSize:13,marginBottom:12}}>{d.purpose?.slice(0,80)}...</p>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
              <span style={chip}>{d.software}</span>
              <span style={chip}>{d.subsystem}</span>
              <span style={{...chip,background:d.difficulty==='Beginner'?'#d4edda':d.difficulty==='Intermediate'?'#fff3cd':'#f8d7da'}}>{d.difficulty}</span>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'#888'}}>
              <span>by {d.designerName}</span>
              <span>❤️ {d.likesCount} · ⏱ {d.estTimeMin}min</span>
            </div>
          </div>
        ))}
        {filtered.length===0 && <p style={{color:'#888'}}>No designs found.</p>}
      </div>
    </div>
  )
}

const chip = {background:'#e8e8e8',borderRadius:4,padding:'2px 8px',fontSize:11,fontWeight:600}

function PostDesignPage({API, headers, user, onDone}) {
  const [form, setForm] = useState({title:'',purpose:'',software:'SolidWorks',version:'',subsystem:'Braking',material:'',difficulty:'Beginner',estTimeMin:60,prerequisites:'',tags:''})
  const [design, setDesign] = useState(null)
  const [stepName, setStepName] = useState('')
  const [stepDesc, setStepDesc] = useState('')
  const [stepList, setStepList] = useState([])
  const [msg, setMsg] = useState('')

  async function saveDesign() {
    const body = {...form, prerequisites:form.prerequisites.split(',').map(s=>s.trim()), tags:form.tags.split(',').map(s=>s.trim())}
    const res = await axios.post(`${API}/designs`, body, {headers})
    setDesign(res.data)
    setMsg('Design saved! Now add steps.')
  }

  async function addStep() {
    if(!stepName||!stepDesc) return setMsg('Step name and description required')
    const res = await axios.post(`${API}/designs/${design._id}/steps`, {stepName, description:stepDesc}, {headers})
    setStepList(p=>[...p, res.data])
    setStepName(''); setStepDesc('')
    setMsg(`Step ${stepList.length+1} added!`)
  }

  async function publish() {
    if(stepList.length<7) return setMsg('Add at least 7 steps to publish!')
    await axios.put(`${API}/designs/${design._id}`, {status:'published'}, {headers})
    setMsg('Published! 🎉')
    setTimeout(onDone, 1500)
  }

  const f = (k,v) => setForm(p=>({...p,[k]:v}))

  return (
    <div style={{maxWidth:700,margin:'0 auto',padding:24}}>
      <h2>Post a New Design</h2>
      {!design ? (
        <div style={{background:'white',padding:24,borderRadius:12,display:'flex',flexDirection:'column',gap:12}}>
          <input placeholder="Design Title *" value={form.title} onChange={e=>f('title',e.target.value)} style={inp} />
          <textarea placeholder="Purpose / Use in vehicle *" value={form.purpose} onChange={e=>f('purpose',e.target.value)} rows={3} style={inp} />
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
            <select value={form.software} onChange={e=>f('software',e.target.value)} style={inp}>
              {['SolidWorks','Fusion 360','AutoCAD','CATIA','FreeCAD','NX','Creo'].map(s=><option key={s}>{s}</option>)}
            </select>
            <select value={form.subsystem} onChange={e=>f('subsystem',e.target.value)} style={inp}>
              {['Engine','Braking','Suspension','Steering','Chassis/Body','Transmission','Drivetrain'].map(s=><option key={s}>{s}</option>)}
            </select>
            <select value={form.difficulty} onChange={e=>f('difficulty',e.target.value)} style={inp}>
              {['Beginner','Intermediate','Advanced'].map(d=><option key={d}>{d}</option>)}
            </select>
            <input placeholder="Est. Time (min)" type="number" value={form.estTimeMin} onChange={e=>f('estTimeMin',+e.target.value)} style={inp} />
          </div>
          <input placeholder="Material (e.g. Grey Cast Iron)" value={form.material} onChange={e=>f('material',e.target.value)} style={inp} />
          <input placeholder="Prerequisites (comma-separated)" value={form.prerequisites} onChange={e=>f('prerequisites',e.target.value)} style={inp} />
          <input placeholder="Tags (comma-separated)" value={form.tags} onChange={e=>f('tags',e.target.value)} style={inp} />
          <button onClick={saveDesign} style={{padding:'10px',background:'#1a1a2e',color:'white',border:'none',borderRadius:6,cursor:'pointer'}}>Save & Add Steps →</button>
        </div>
      ) : (
        <div style={{background:'white',padding:24,borderRadius:12}}>
          <h3>{design.title} — Step Builder</h3>
          <p style={{color:'#666',fontSize:13}}>Steps added: <b>{stepList.length}</b>/100 {stepList.length<7 && `(need ${7-stepList.length} more to publish)`}</p>
          <input placeholder="Step Name *" value={stepName} onChange={e=>setStepName(e.target.value)} style={inp} />
          <textarea placeholder="Description *" value={stepDesc} onChange={e=>setStepDesc(e.target.value)} rows={3} style={inp} />
          <div style={{display:'flex',gap:10}}>
            <button onClick={addStep} style={{flex:1,padding:'10px',background:'#1a1a2e',color:'white',border:'none',borderRadius:6,cursor:'pointer'}}>Add Step {stepList.length+1}</button>
            {stepList.length>=7 && <button onClick={publish} style={{flex:1,padding:'10px',background:'#28a745',color:'white',border:'none',borderRadius:6,cursor:'pointer'}}>✅ Publish</button>}
          </div>
          {msg && <p style={{color:'green',marginTop:10}}>{msg}</p>}
          <div style={{marginTop:16}}>
            {stepList.map(s=>(
              <div key={s._id} style={{background:'#f8f9fa',borderRadius:8,padding:'10px 14px',marginBottom:8,borderLeft:'3px solid #1a1a2e'}}>
                <b>Step {s.order}: {s.stepName}</b>
                <p style={{color:'#666',fontSize:13,margin:'4px 0 0'}}>{s.description.slice(0,80)}...</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {msg && !design && <p style={{color:'green',marginTop:10}}>{msg}</p>}
    </div>
  )
}

function ViewerPage({design, steps, comments, API, headers, user, onBack, onComment}) {
  const [currentStep, setCurrentStep] = useState(0)
  const [commentText, setCommentText] = useState('')
  const [liked, setLiked] = useState(false)

  async function toggleLike() {
    await axios.post(`${API}/designs/${design._id}/like`, {}, {headers})
    setLiked(p=>!p)
  }

  async function postComment() {
    if(!commentText.trim()) return
    const res = await axios.post(`${API}/designs/${design._id}/comments`, {text:commentText}, {headers})
    onComment(res.data)
    setCommentText('')
  }

  const step = steps[currentStep]

  return (
    <div style={{maxWidth:900,margin:'0 auto',padding:24}}>
      <button onClick={onBack} style={{marginBottom:16,background:'none',border:'1px solid #ccc',padding:'6px 14px',borderRadius:6,cursor:'pointer'}}>← Back</button>
      <div style={{background:'white',borderRadius:12,padding:24,marginBottom:20}}>
        <h2>{design.title}</h2>
        <p style={{color:'#666'}}>{design.purpose}</p>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}>
          <span style={chip}>{design.software}</span>
          <span style={chip}>{design.subsystem}</span>
          <span style={chip}>{design.difficulty}</span>
          <span style={chip}>⏱ {design.estTimeMin}min</span>
          <span style={chip}>📐 {design.material}</span>
        </div>
        <button onClick={toggleLike} style={{background:liked?'#dc3545':'#eee',color:liked?'white':'black',border:'none',borderRadius:6,padding:'8px 16px',cursor:'pointer'}}>
          {liked?'❤️ Liked':'🤍 Like'} {design.likesCount+(liked?1:0)}
        </button>
      </div>

      {steps.length>0 && step && (
        <div style={{display:'grid',gridTemplateColumns:'180px 1fr',gap:20}}>
          <div>
            {steps.map((s,i)=>(
              <div key={s._id} onClick={()=>setCurrentStep(i)} style={{padding:'8px 10px',borderRadius:6,marginBottom:4,cursor:'pointer',background:i===currentStep?'#1a1a2e':'#f0f0f0',color:i===currentStep?'white':'black',fontSize:12}}>
                {s.order}. {s.stepName}
              </div>
            ))}
          </div>
          <div style={{background:'white',borderRadius:12,padding:24}}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:12}}>
              <h3>Step {step.order}: {step.stepName}</h3>
              <span style={{color:'#888',fontSize:12}}>Step {currentStep+1} of {steps.length}</span>
            </div>
            <div style={{height:160,background:'#f0f0f0',borderRadius:8,display:'flex',alignItems:'center',justifyContent:'center',fontSize:48,marginBottom:16}}>⚙️</div>
            <p style={{lineHeight:1.7}}>{step.description}</p>
            <div style={{display:'flex',justifyContent:'space-between',marginTop:20}}>
              <button onClick={()=>setCurrentStep(p=>Math.max(0,p-1))} disabled={currentStep===0} style={{padding:'8px 20px',borderRadius:6,border:'1px solid #ccc',cursor:'pointer',opacity:currentStep===0?.4:1}}>← Prev</button>
              <button onClick={()=>setCurrentStep(p=>Math.min(steps.length-1,p+1))} disabled={currentStep===steps.length-1} style={{padding:'8px 20px',borderRadius:6,background:'#1a1a2e',color:'white',border:'none',cursor:'pointer',opacity:currentStep===steps.length-1?.4:1}}>Next →</button>
            </div>
          </div>
        </div>
      )}

      <div style={{background:'white',borderRadius:12,padding:24,marginTop:20}}>
        <h3>💬 Comments ({comments.length})</h3>
        <div style={{display:'flex',gap:10,marginBottom:16}}>
          <input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Ask a question..." style={{...inp,marginBottom:0,flex:1}} />
          <button onClick={postComment} style={{padding:'10px 20px',background:'#1a1a2e',color:'white',border:'none',borderRadius:6,cursor:'pointer'}}>Post</button>
        </div>
        {comments.map(c=>(
          <div key={c._id} style={{background:'#f8f9fa',borderRadius:8,padding:'10px 14px',marginBottom:8}}>
            <b style={{fontSize:13}}>{c.userName}</b>
            <p style={{margin:'4px 0 0',fontSize:13,color:'#444'}}>{c.text}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default App