import { useMemo, useState, type CSSProperties } from 'react'
import '~/styles/student-id-cards.css'

const learners = [
  {
    id: 'REN-2401',
    name: 'Amina Nambasa',
    className: 'Senior 4 North',
    year: '2027',
    initials: 'AN',
  },
  {
    id: 'REN-2388',
    name: 'Brian Ochieng',
    className: 'Senior 3 East',
    year: '2027',
    initials: 'BO',
  },
  {
    id: 'REN-2374',
    name: 'Cynthia Ayaa',
    className: 'Senior 2 West',
    year: '2027',
    initials: 'CA',
  },
  {
    id: 'REN-2369',
    name: 'Daniel Mugisha',
    className: 'Senior 5 North',
    year: '2027',
    initials: 'DM',
  },
  {
    id: 'REN-2352',
    name: 'Esther Nakato',
    className: 'Senior 1 East',
    year: '2027',
    initials: 'EN',
  },
]
type CardSide = 'front' | 'back'

// prettier-ignore
export function StudentIdCardsWorkspace() {
  const [selectedIds, setSelectedIds] = useState<string[]>(['REN-2401'])
  const [activeLearnerId, setActiveLearnerId] = useState('REN-2401')
  const [side, setSide] = useState<CardSide>('front')
  const [accent, setAccent] = useState('#4059c7')
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape')
  const [showPhoto, setShowPhoto] = useState(true)
  const [showClass, setShowClass] = useState(true)
  const [showYear, setShowYear] = useState(true)
  const [showQr, setShowQr] = useState(true)
  const [templateName, setTemplateName] = useState('Standard student card')
  const [schoolName, setSchoolName] = useState('GREENHILL COLLEGE')
  const [schoolAddress, setSchoolAddress] = useState('Kira Road, Kampala')
  const [schoolPhone, setSchoolPhone] = useState('+256 700 000 000')
  const [schoolEmail, setSchoolEmail] = useState('info@greenhill.example')
  const [schoolLogoUrl, setSchoolLogoUrl] = useState('')
  const [studentPhotoUrls, setStudentPhotoUrls] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const activeLearner = learners.find((learner) => learner.id === activeLearnerId) ?? learners[0]
  const selectedLearners = useMemo(() => learners.filter((learner) => selectedIds.includes(learner.id)), [selectedIds])
  const allSelected = selectedIds.length === learners.length
  if (!activeLearner) return null

  function toggleLearner(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
    setActiveLearnerId(id)
  }
  function printCards() {
    if (selectedLearners.length === 0) {
      setNotice('Select at least one learner before preparing cards.')
      return
    }
    setNotice('Print preview opened. Confirm 100% / actual size in your printer settings.')
    window.print()
  }

  return (
    <section className="id-card-workspace">
      <header className="id-card-heading">
        <div>
          <div className="module-eyebrow">STUDENT RECORDS / IDENTITY</div>
          <h1>Student ID cards</h1>
          <p>Design school identity cards, preview learner details and prepare single or batch print runs.</p>
        </div>
        <div className="id-card-heading-actions">
          <span className="id-card-demo-label">DEMO · SAMPLE RECORDS</span>
          <button className="module-button primary" onClick={printCards}>Print {selectedIds.length || ''} card{selectedIds.length === 1 ? '' : 's'}</button>
        </div>
      </header>

      <div className="id-card-stats">
        <article><span>Template</span><strong>{templateName || 'Untitled template'}</strong><small>Draft preview</small></article>
        <article><span>Selected learners</span><strong>{selectedIds.length}</strong><small>Of {learners.length} sample records</small></article>
        <article><span>Card size</span><strong>CR80 · 85.6 × 54 mm</strong><small>Standard PVC card</small></article>
        <article><span>Print status</span><strong>Not issued</strong><small>No student identity changed</small></article>
      </div>

      <div className="id-card-layout">
        <aside className="id-card-panel id-card-controls">
          <div className="id-card-panel-heading"><div><h2>Card designer</h2><p>Configure the template preview.</p></div><span>01</span></div>
          <label className="id-card-label">Template name<input value={templateName} maxLength={80} onChange={(event) => setTemplateName(event.target.value)} /></label>
          <label className="id-card-label">School display name<input value={schoolName} maxLength={100} onChange={(event) => setSchoolName(event.target.value.toUpperCase())} /></label>
          <label className="id-card-label">School address<input value={schoolAddress} maxLength={160} onChange={(event) => setSchoolAddress(event.target.value)} /></label>
          <label className="id-card-label">School telephone<input value={schoolPhone} maxLength={40} onChange={(event) => setSchoolPhone(event.target.value)} /></label>
          <label className="id-card-label">School email<input value={schoolEmail} maxLength={120} onChange={(event) => setSchoolEmail(event.target.value)} /></label>
          <label className="id-card-label">School logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (!file) return; if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) { setNotice('Choose a PNG, JPEG or WebP logo smaller than 2 MB.'); return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') setSchoolLogoUrl(reader.result); }; reader.readAsDataURL(file); }} /></label>
          <label className="id-card-label">Card orientation<select value={orientation} onChange={(event) => setOrientation(event.target.value as 'landscape' | 'portrait')}><option value="landscape">Landscape · CR80</option><option value="portrait">Portrait</option></select></label>
          <label className="id-card-label">Accent colour<div className="id-card-color-control"><input aria-label="Accent colour" type="color" value={accent} onChange={(event) => setAccent(event.target.value)} /><code>{accent.toUpperCase()}</code></div></label>
          <div className="id-card-option-list">
            <label><input type="checkbox" checked={showPhoto} onChange={(event) => setShowPhoto(event.target.checked)} /> Student photo</label>
            <label><input type="checkbox" checked={showClass} onChange={(event) => setShowClass(event.target.checked)} /> Class and stream</label>
            <label><input type="checkbox" checked={showYear} onChange={(event) => setShowYear(event.target.checked)} /> Academic year</label>
            <label><input type="checkbox" checked={showQr} onChange={(event) => setShowQr(event.target.checked)} /> QR verification mark</label>
          </div>
          <div className="id-card-privacy-note"><strong>Privacy by design</strong><span>The QR area in this preview is illustrative. Production QR codes will contain an opaque revocable token, never student personal information.</span></div>
          <div className="id-card-template-actions"><button className="module-button secondary" onClick={() => { setTemplateName('Standard student card'); setAccent('#4059c7'); setOrientation('landscape'); setShowPhoto(true); setShowClass(true); setShowYear(true); setShowQr(true); setNotice('Standard template preview restored.') }}>Reset template</button><button className="module-button primary" onClick={() => setNotice('Template changes are held in this demo only. Saving will be enabled after school permissions and database services are connected.')}>Save template</button></div>
        </aside>

        <section className="id-card-panel id-card-preview-panel">
          <div className="id-card-panel-heading"><div><h2>Live card preview</h2><p>Switch sides and select a learner to preview.</p></div><div className="id-card-side-switch"><button className={side === 'front' ? 'active' : ''} onClick={() => setSide('front')}>Front</button><button className={side === 'back' ? 'active' : ''} onClick={() => setSide('back')}>Back</button></div></div>
          <div className="id-card-stage">
            <article className={'student-id-card ' + orientation + ' ' + side} style={{ '--card-accent': accent } as CSSProperties & { '--card-accent': string }}>
              {side === 'front' ? <>
                <div className="student-id-card-top"><div className="student-id-school-logo">{schoolLogoUrl ? <img src={schoolLogoUrl} alt={schoolName + ' logo'} /> : (schoolName.trim().charAt(0) || 'S')}</div><div><strong>{schoolName || 'SCHOOL NAME'}</strong><span>LEARNER IDENTITY CARD</span></div></div>
                <div className="student-id-card-main">
                  {showPhoto && <div className="student-id-photo">{studentPhotoUrls[activeLearner.id] ? <img src={studentPhotoUrls[activeLearner.id]} alt={activeLearner.name} /> : activeLearner.initials}</div>}
                  <div className="student-id-card-details"><strong className="student-id-name">{activeLearner.name}</strong><span>STUDENT NUMBER</span><b>{activeLearner.id}</b>{showClass && <small>{activeLearner.className}</small>}{showYear && <small>ACADEMIC YEAR {activeLearner.year}</small>}</div>
                </div>
                <div className="student-id-card-footer"><span>AUTHORISED SCHOOL IDENTIFICATION</span><span>RENDO / {activeLearner.year}</span></div>
              </> : <>
                <div className="student-id-card-back-title">{schoolName}</div>
                <div className="student-id-card-back-copy"><strong>IF FOUND, PLEASE RETURN</strong><span>{schoolName}, {schoolAddress}</span><span>Tel: {schoolPhone}</span><span>{schoolEmail}</span></div>
                {showQr && <div className="student-id-qr" aria-label="Illustrative QR code"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>}
                <div className="student-id-card-back-foot">This card remains the property of the school.</div>
              </>}
            </article>
          </div>
          <div className="id-card-print-note"><span>Print guidance</span> Use actual size / 100% scaling. Test one card before a full batch.</div>
        </section>

        <aside className="id-card-panel id-card-roster">
          <div className="id-card-panel-heading"><div><h2>Choose learners</h2><p>Preview and select the print batch.</p></div><span>{selectedIds.length} selected</span></div>
          <div className="id-card-roster-actions"><button onClick={() => setSelectedIds(allSelected ? [] : learners.map((learner) => learner.id))}>{allSelected ? 'Clear all' : 'Select all'}</button><span>{selectedIds.length} / {learners.length}</span></div>
          <label className="id-card-label id-card-photo-upload">Photo for {activeLearner.name}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (!file) return; if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { setNotice('Choose a PNG, JPEG or WebP student photo smaller than 5 MB.'); return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') setStudentPhotoUrls((current) => ({ ...current, [activeLearner.id]: reader.result as string })); }; reader.readAsDataURL(file); }} /></label>
          <div className="id-card-learner-list">
            {learners.map((learner) => <label className={'id-card-learner ' + (activeLearnerId === learner.id ? 'active' : '')} key={learner.id}>
              <input type="checkbox" checked={selectedIds.includes(learner.id)} onChange={() => toggleLearner(learner.id)} />
              <span className="id-card-learner-avatar">{learner.initials}</span>
              <span className="id-card-learner-copy"><strong>{learner.name}</strong><small>{learner.className} · {learner.id}</small></span>
              <button type="button" onClick={(event) => { event.preventDefault(); setActiveLearnerId(learner.id) }}>Preview</button>
            </label>)}
          </div>
          <div className="id-card-batch-summary"><strong>Batch preview</strong><span>{selectedLearners.length} cards selected</span><small>Production batch issue will validate each learner, show errors and require confirmation before committing.</small></div>
        </aside>
      </div>
      {notice && <div className="id-card-notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}

      <div className={"id-card-print-sheet print-fronts " + orientation} aria-hidden="true">
        {selectedLearners.map((learner) => <article className={"student-id-card print-card " + orientation} key={learner.id} style={{ '--card-accent': accent } as CSSProperties & { '--card-accent': string }}>
          <div className="student-id-card-top"><div className="student-id-school-logo">{schoolLogoUrl ? <img src={schoolLogoUrl} alt="" /> : 'G'}</div><div><strong>{schoolName}</strong><span>LEARNER IDENTITY CARD</span></div></div>
          <div className="student-id-card-main">{showPhoto && <div className="student-id-photo">{studentPhotoUrls[learner.id] ? <img src={studentPhotoUrls[learner.id]} alt="" /> : learner.initials}</div>}<div className="student-id-card-details"><strong className="student-id-name">{learner.name}</strong><span>STUDENT NUMBER</span><b>{learner.id}</b>{showClass && <small>{learner.className}</small>}{showYear && <small>ACADEMIC YEAR {learner.year}</small>}</div></div>
          <div className="student-id-card-footer"><span>AUTHORISED SCHOOL IDENTIFICATION</span><span>2027</span></div>
        </article>)}
      </div>
      <div className={"id-card-print-sheet print-backs " + orientation} aria-hidden="true">
        {selectedLearners.map((learner) => <article className={"student-id-card print-card back " + orientation} key={learner.id} style={{ '--card-accent': accent } as CSSProperties & { '--card-accent': string }}>
          <div className="student-id-card-back-title">{schoolName}</div>
          <div className="student-id-card-back-copy"><strong>IF FOUND, PLEASE RETURN</strong><span>{schoolName}, {schoolAddress}</span><span>Tel: {schoolPhone}</span><span>{schoolEmail}</span></div>
          {showQr && <div className="student-id-qr" />}
          <div className="student-id-card-back-foot">This card remains the property of the school. {learner.id}</div>
        </article>)}
      </div>
    </section>
  )
}
