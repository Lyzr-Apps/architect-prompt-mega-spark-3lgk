'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Sidebar from './sections/Sidebar'
import Dashboard from './sections/Dashboard'
import Discovery from './sections/Discovery'
import PRDBuilder from './sections/PRDBuilder'
import type { Project, ChatMessage } from './sections/Sidebar'

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const STORAGE_KEY = 'architect_projects'

function loadProjects(): Project[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveProjects(projects: Project[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
  } catch {
    // storage full or unavailable
  }
}

export default function Page() {
  const [projects, setProjects] = useState<Project[]>([])
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)
  const [currentView, setCurrentView] = useState<'dashboard' | 'discovery' | 'prd-builder'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Load projects from localStorage on mount
  useEffect(() => {
    const loaded = loadProjects()
    setProjects(loaded)
    setMounted(true)
  }, [])

  // Persist projects to localStorage on every change
  useEffect(() => {
    if (mounted) {
      saveProjects(projects)
    }
  }, [projects, mounted])

  const currentProject = projects.find((p) => p.id === currentProjectId) ?? null

  const handleNewProject = useCallback((name?: string) => {
    const projectName = name || 'Untitled Project'
    const newProject: Project = {
      id: crypto.randomUUID(),
      name: projectName,
      status: 'discovery',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      discoverySessionId: crypto.randomUUID(),
      prdSessionId: crypto.randomUUID(),
      requirementsBrief: null,
      prd: null,
      discoveryMessages: [],
      prdMessages: [],
      iterationNumber: 0,
    }
    setProjects((prev) => [newProject, ...prev])
    setCurrentProjectId(newProject.id)
    setCurrentView('discovery')
  }, [])

  const handleDeleteProject = useCallback((projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId))
    if (currentProjectId === projectId) {
      setCurrentProjectId(null)
      setCurrentView('dashboard')
    }
  }, [currentProjectId])

  const handleSelectProject = useCallback((projectId: string) => {
    setCurrentProjectId(projectId)
    const project = projects.find((p) => p.id === projectId)
    if (project) {
      if (project.status === 'discovery') {
        setCurrentView('discovery')
      } else {
        setCurrentView('prd-builder')
      }
    }
  }, [projects])

  const handleOpenProject = useCallback((projectId: string) => {
    handleSelectProject(projectId)
  }, [handleSelectProject])

  const handleUpdateProject = useCallback((updates: Partial<Project>) => {
    if (!currentProjectId) return
    setProjects((prev) =>
      prev.map((p) => (p.id === currentProjectId ? { ...p, ...updates } : p))
    )
  }, [currentProjectId])

  const handleNavigate = useCallback((view: 'dashboard' | 'discovery' | 'prd-builder') => {
    setCurrentView(view)
    if (view === 'dashboard') {
      setCurrentProjectId(null)
    }
  }, [])

  const handleSidebarNewProject = useCallback(() => {
    handleNewProject()
  }, [handleNewProject])

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center animate-pulse">
            <div className="w-5 h-5 rounded bg-primary/50" />
          </div>
          <span className="text-sm text-muted-foreground">Loading Architect...</span>
        </div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-background text-foreground flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          projects={projects}
          currentProjectId={currentProjectId}
          currentView={currentView}
          onNavigate={handleNavigate}
          onSelectProject={handleSelectProject}
          onNewProject={handleSidebarNewProject}
          onDeleteProject={handleDeleteProject}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {currentView === 'dashboard' && (
            <Dashboard
              projects={projects}
              onNewProject={handleNewProject}
              onOpenProject={handleOpenProject}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {currentView === 'discovery' && currentProject && (
            <Discovery
              project={currentProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onSetActiveAgent={setActiveAgentId}
            />
          )}

          {currentView === 'prd-builder' && currentProject && (
            <PRDBuilder
              project={currentProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onSetActiveAgent={setActiveAgentId}
            />
          )}

          {/* Fallback if no project selected for non-dashboard views */}
          {currentView !== 'dashboard' && !currentProject && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-3">No project selected</p>
                <button
                  onClick={() => handleNavigate('dashboard')}
                  className="text-sm text-primary hover:underline"
                >
                  Go to Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
