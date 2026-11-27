import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import answerBgImg from './assets/answer_bg.png'

document.documentElement.style.setProperty('--answer-bg-url', `url("${answerBgImg}")`)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)