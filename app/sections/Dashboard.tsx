'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { HiOutlinePlus, HiOutlineSearch, HiOutlineTrash } from 'react-icons/hi'
import { HiOutlineRocketLaunch, HiOutlineChatBubbleLeftRight, HiOutlineDocumentText, HiOutlineClock, HiOutlineArchiveBox } from 'react-icons/hi2'

interface Project {
  id: string
  name: string
  status: 'discovery' | 'prd-draft' | 'complete'
  createdAt: string
  updatedAt: string
  discoverySessionId: string
  prdSessionId: string
  requirementsBrief: any | null
  prd: any | null
  discoveryMessages: any[]
  prdMessages: any[]
  iterationNumber: number
}

interface DashboardProps {
  projects: Project[]
  onNewProject: (name: string) => void
  onOpenProject: (projectId: string) => void
  onDeleteProject: (projectId: string) => void
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'discovery':
      return <Badge className="bg-primary text-primary-foreground text-xs">Discovery</Badge>
    case 'prd-draft':
      return <Badge className="bg-[hsl(191,97%,70%)] text-[hsl(231,18%,10%)] text-xs">PRD Draft</Badge>
    case 'complete':
      return <Badge className="bg-accent text-accent-foreground text-xs">Complete</Badge>
    default:
      return <Badge variant="secondary" className="text-xs">{status}</Badge>
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'discovery':
      return <HiOutlineChatBubbleLeftRight className="w-5 h-5 text-primary" />
    case 'prd-draft':
      return <HiOutlineDocumentText className="w-5 h-5 text-[hsl(191,97%,70%)]" />
    case 'complete':
      return <HiOutlineDocumentText className="w-5 h-5 text-accent" />
    default:
      return <HiOutlineDocumentText className="w-5 h-5 text-muted-foreground" />
  }
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return 'Unknown'
  }
}

export default function Dashboard({ projects, onNewProject, onOpenProject, onDeleteProject }: DashboardProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [showNewProjectInput, setShowNewProjectInput] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleCreateProject = () => {
    const name = newProjectName.trim()
    if (!name) return
    onNewProject(name)
    setNewProjectName('')
    setShowNewProjectInput(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreateProject()
    if (e.key === 'Escape') {
      setShowNewProjectInput(false)
      setNewProjectName('')
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground mb-1">Projects</h1>
        <p className="text-sm text-muted-foreground">Design and build AI-powered applications from discovery to PRD</p>
      </div>

      {/* Search and New Project bar */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-card border-border rounded-xl"
          />
        </div>
        <Button
          onClick={() => setShowNewProjectInput(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
        >
          <HiOutlinePlus className="w-4 h-4 mr-2" />
          New Project
        </Button>
      </div>

      {/* New Project Input */}
      {showNewProjectInput && (
        <Card className="mb-6 bg-card border-primary/30 rounded-2xl shadow-xl shadow-primary/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                <HiOutlineRocketLaunch className="w-5 h-5 text-primary" />
              </div>
              <Input
                autoFocus
                placeholder="Enter project name..."
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1 bg-secondary border-border rounded-xl"
              />
              <Button
                onClick={handleCreateProject}
                disabled={!newProjectName.trim()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl"
                size="sm"
              >
                Create
              </Button>
              <Button
                variant="ghost"
                onClick={() => { setShowNewProjectInput(false); setNewProjectName('') }}
                className="text-muted-foreground rounded-xl"
                size="sm"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {projects.length === 0 && !showNewProjectInput && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mb-6 shadow-xl">
            <HiOutlineArchiveBox className="w-10 h-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">Create your first project</h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-sm text-center">
            Start by creating a new project. The discovery agent will guide you through requirements gathering, then generate a detailed PRD.
          </p>
          <Button
            onClick={() => setShowNewProjectInput(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
          >
            <HiOutlinePlus className="w-4 h-4 mr-2" />
            New Project
          </Button>
        </div>
      )}

      {/* Project Grid */}
      {filteredProjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              className="bg-card border-border rounded-2xl shadow-lg hover:shadow-xl hover:border-primary/30 transition-all duration-300 cursor-pointer group"
              onClick={() => onOpenProject(project.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center',
                      project.status === 'discovery' && 'bg-primary/20',
                      project.status === 'prd-draft' && 'bg-[hsl(191,97%,70%)]/20',
                      project.status === 'complete' && 'bg-accent/20'
                    )}>
                      {getStatusIcon(project.status)}
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold text-foreground">{project.name}</CardTitle>
                      {getStatusBadge(project.status)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteProject(project.id)
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-muted-foreground hover:text-destructive transition-all rounded-lg hover:bg-destructive/10"
                    aria-label="Delete project"
                  >
                    <HiOutlineTrash className="w-4 h-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <HiOutlineClock className="w-3.5 h-3.5" />
                    <span>{formatDate(project.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <HiOutlineChatBubbleLeftRight className="w-3.5 h-3.5" />
                    <span>{project.discoveryMessages.length} msgs</span>
                  </div>
                  {project.iterationNumber > 0 && (
                    <div className="flex items-center gap-1">
                      <HiOutlineDocumentText className="w-3.5 h-3.5" />
                      <span>v{project.iterationNumber}</span>
                    </div>
                  )}
                </div>
                <div className="mt-3 pt-3 border-t border-border">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-primary hover:bg-primary/10 rounded-xl text-xs"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenProject(project.id)
                    }}
                  >
                    {project.status === 'discovery' ? 'Continue Discovery' : project.status === 'prd-draft' ? 'Edit PRD' : 'View PRD'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* No Results */}
      {projects.length > 0 && filteredProjects.length === 0 && (
        <div className="text-center py-12">
          <HiOutlineSearch className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No projects match your search</p>
        </div>
      )}

      {/* Agent Info */}
      <div className="mt-12 pt-6 border-t border-border">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">AI Agents</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center gap-3 px-4 py-3 bg-secondary rounded-xl">
            <div className="w-2 h-2 rounded-full bg-accent" />
            <div>
              <p className="text-xs font-medium text-foreground">Discovery Agent</p>
              <p className="text-[10px] text-muted-foreground">Requirements gathering via conversation</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-secondary rounded-xl">
            <div className="w-2 h-2 rounded-full bg-accent" />
            <div>
              <p className="text-xs font-medium text-foreground">PRD Builder Agent</p>
              <p className="text-[10px] text-muted-foreground">Generates and iterates on PRD documents</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
