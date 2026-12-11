import React, { Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import HikePage from './pages/HikePage'
import TransitionProvider from './components/Transition'
import './App.css'

const ProjectsPage = React.lazy(() => import('./pages/ProjectsPage'))
const DesktopPage = React.lazy(() => import('./pages/DesktopPage'))

function App() {
  return (
    <BrowserRouter>
      <TransitionProvider>
      <Routes>
        <Route path="/projects/:slug?" element={
          <Suspense fallback={<div style={{ minHeight: '100vh', background: '#efeeea' }} />}>
            <ProjectsPage />
          </Suspense>
        } />
        <Route path="/" element={<HikePage />} />
        <Route path="/classic" element={<Home />} />
        <Route path="/os" element={
          <Suspense fallback={<div className="h-screen w-screen bg-black" />}>
            <DesktopPage />
          </Suspense>
        } />
      </Routes>
      </TransitionProvider>
    </BrowserRouter>
  )
}

export default App
