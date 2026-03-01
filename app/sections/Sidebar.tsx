'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { HiOutlineCode, HiOutlinePlus, HiOutlineHome, HiOutlineTrash } from 'react-icons/hi'
import { HiOutlineChatBubbleLeftRight, HiOutlineDocumentText } from 'react-icons/hi2'

export interface Project {
  id: string
  name: string
  status: 'discovery' | 'prd-draft' | 'complete'
  createdAt: string
  updatedAt: string
  discoverySessionId: string
  prdSessionId: string
  requirementsBrief: any | null
  prd: any | null
  discoveryMessages: ChatMessage[]
  prdMessages: ChatMessage[]
  iterationNumber: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
}

interface SidebarProps {
  projects: Project[]
  currentProjectId: string | null
  currentView: 'dashboard' | 'discovery' | 'prd-builder'
  onNavigate: (view: 'dashboard' | 'discovery' | 'prd-builder') => void
  onSelectProject: (projectId: string) => void
  onNewProject: () => void
  onDeleteProject: (projectId: string) => void
  collapsed: boolean
  onToggleCollapse: () => void
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'discovery':
      return <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0">Discovery</Badge>
    case 'prd-draft':
      return <Badge className="bg-[hsl(191,97%,70%)] text-[hsl(231,18%,10%)] text-[10px] px-1.5 py-0">PRD Draft</Badge>
    case 'complete':
      return <Badge className="bg-accent text-accent-foreground text-[10px] px-1.5 py-0">Complete</Badge>
    default:
      return <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{status}</Badge>
  }
}

export default function Sidebar({
  projects,
  currentProjectId,
  currentView,
  onNavigate,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <div
      className={cn(
        'h-screen flex flex-col border-r border-[hsl(232,16%,22%)] transition-all duration-300',
        collapsed ? 'w-16' : 'w-[280px]'
      )}
      style={{ background: 'hsl(231, 18%, 12%)' }}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-[hsl(232,16%,22%)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/25">
            <HiOutlineCode className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <span className="text-lg font-bold tracking-tight text-foreground">Architect</span>
          )}
        </div>
        <button
          onClick={onToggleCollapse}
          className="text-muted-foreground hover:text-foreground transition-colors p-1"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
          )}
        </button>
      </div>

      {/* Navigation */}
      <div className="px-3 py-3 space-y-1">
        <button
          onClick={() => onNavigate('dashboard')}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200',
            currentView === 'dashboard'
              ? 'bg-[hsl(232,16%,20%)] text-foreground'
              : 'text-muted-foreground hover:text-foreground hover:bg-[hsl(232,16%,20%)]'
          )}
        >
          <HiOutlineHome className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Dashboard</span>}
        </button>
      </div>

      {/* New Project Button */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <Button
            onClick={onNewProject}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
            size="sm"
          >
            <HiOutlinePlus className="w-4 h-4 mr-2" />
            New Project
          </Button>
        </div>
      )}
      {collapsed && (
        <div className="px-3 pb-2 flex justify-center">
          <button
            onClick={onNewProject}
            className="w-10 h-10 rounded-xl bg-primary hover:bg-primary/90 text-white flex items-center justify-center shadow-lg shadow-primary/20 transition-colors"
          >
            <HiOutlinePlus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Projects List */}
      {!collapsed && (
        <>
          <div className="px-4 pt-3 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Projects
            </span>
          </div>
          <ScrollArea className="flex-1 px-3">
            <div className="space-y-1 pb-4">
              {projects.length === 0 && (
                <p className="text-xs text-muted-foreground px-3 py-4 text-center">
                  No projects yet
                </p>
              )}
              {projects.map((project) => (
                <div
                  key={project.id}
                  className={cn(
                    'group flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200',
                    currentProjectId === project.id
                      ? 'bg-[hsl(232,16%,20%)] border border-primary/30'
                      : 'hover:bg-[hsl(232,16%,20%)] border border-transparent'
                  )}
                  onClick={() => onSelectProject(project.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      {project.status === 'discovery' && <HiOutlineChatBubbleLeftRight className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                      {project.status === 'prd-draft' && <HiOutlineDocumentText className="w-3.5 h-3.5 text-[hsl(191,97%,70%)] flex-shrink-0" />}
                      {project.status === 'complete' && <HiOutlineDocumentText className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
                      <span className="text-sm font-medium truncate text-foreground">
                        {project.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pl-5">
                      {getStatusBadge(project.status)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteProject(project.id)
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all"
                    aria-label="Delete project"
                  >
                    <HiOutlineTrash className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </>
      )}

      {/* Footer */}
      {!collapsed && (
        <div className="px-4 py-3 border-t border-[hsl(232,16%,22%)]">
          <p className="text-[10px] text-muted-foreground text-center">
            Powered by Lyzr AI Agents
          </p>
        </div>
      )}
    </div>
  )
}
