'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { callAIAgent } from '@/lib/aiAgent'
import { HiOutlineArrowLeft } from 'react-icons/hi'
import { HiOutlinePaperAirplane, HiOutlineCheckCircle, HiOutlineRocketLaunch, HiOutlineChatBubbleLeftRight, HiOutlineUserGroup, HiOutlineCog6Tooth, HiOutlineCircleStack, HiOutlinePuzzlePiece, HiOutlineComputerDesktop, HiOutlineGlobeAlt, HiOutlineDocumentText } from 'react-icons/hi2'

const DISCOVERY_AGENT_ID = '69a451417a1b08cb01c67d44'

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
}

interface Project {
  id: string
  name: string
  status: 'discovery' | 'prd-draft' | 'complete'
  discoverySessionId: string
  requirementsBrief: any | null
  discoveryMessages: ChatMessage[]
  [key: string]: any
}

interface DiscoveryProps {
  project: Project
  onUpdateProject: (updates: Partial<Project>) => void
  onNavigate: (view: 'dashboard' | 'discovery' | 'prd-builder') => void
  onSetActiveAgent: (id: string | null) => void
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

const BRIEF_SECTIONS = [
  { key: 'project_overview', label: 'Project Overview', icon: HiOutlineGlobeAlt },
  { key: 'user_stories', label: 'User Stories', icon: HiOutlineUserGroup },
  { key: 'agent_architecture', label: 'Agent Architecture', icon: HiOutlineCog6Tooth },
  { key: 'workflow', label: 'Workflow', icon: HiOutlineRocketLaunch },
  { key: 'data_sources', label: 'Data Sources', icon: HiOutlineCircleStack },
  { key: 'integrations', label: 'Integrations', icon: HiOutlinePuzzlePiece },
  { key: 'ui_ux', label: 'UI/UX Preferences', icon: HiOutlineComputerDesktop },
]

export default function Discovery({ project, onUpdateProject, onNavigate, onSetActiveAgent }: DiscoveryProps) {
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messages = Array.isArray(project?.discoveryMessages) ? project.discoveryMessages : []
  const brief = project?.requirementsBrief ?? null
  const isBriefComplete = brief?.discovery_complete === true || project?.status === 'prd-draft' || project?.status === 'complete'

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const handleSendMessage = async (userMessage: string) => {
    if (!userMessage.trim() || loading) return
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userMessage.trim(),
      timestamp: new Date().toISOString(),
    }
    const updatedMessages = [...messages, userMsg]
    onUpdateProject({ discoveryMessages: updatedMessages })
    setInputValue('')
    setLoading(true)
    setStatusMessage('')
    onSetActiveAgent(DISCOVERY_AGENT_ID)

    try {
      const result = await callAIAgent(userMessage.trim(), DISCOVERY_AGENT_ID, {
        session_id: project.discoverySessionId,
      })

      if (result.success) {
        const data = result?.response?.result || {}
        const agentText = data?.message || result?.response?.message || 'I received your message. Let me process that.'
        const reqBrief = data?.requirements_brief || null
        const discoveryComplete = data?.discovery_complete || false

        const agentMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'agent',
          content: typeof agentText === 'string' ? agentText : JSON.stringify(agentText),
          timestamp: new Date().toISOString(),
        }

        const newMessages = [...updatedMessages, agentMsg]
        const updates: Partial<Project> = {
          discoveryMessages: newMessages,
          updatedAt: new Date().toISOString(),
        }

        if (reqBrief && discoveryComplete) {
          const briefObj = typeof reqBrief === 'string' ? (() => { try { return JSON.parse(reqBrief) } catch { return { raw: reqBrief, discovery_complete: true } } })() : reqBrief
          updates.requirementsBrief = { ...briefObj, discovery_complete: true }
          updates.status = 'prd-draft'
          setStatusMessage('Discovery complete! Requirements brief generated.')
        }
        onUpdateProject(updates)
      } else {
        const errorMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'agent',
          content: 'I encountered an issue processing your request. Please try again.',
          timestamp: new Date().toISOString(),
        }
        onUpdateProject({ discoveryMessages: [...updatedMessages, errorMsg] })
        setStatusMessage('Error communicating with agent. Please retry.')
      }
    } catch {
      setStatusMessage('Network error. Please check your connection.')
    } finally {
      setLoading(false)
      onSetActiveAgent(null)
    }
  }

  const handleStartDiscovery = () => {
    handleSendMessage("I'd like to start the discovery process for my new application. Please guide me through the requirements gathering.")
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage(inputValue)
    }
  }

  function renderBriefSection(sectionKey: string) {
    if (!brief) return <span className="text-xs text-muted-foreground italic">Awaiting discovery...</span>
    const val = brief?.[sectionKey]
    if (!val) return <span className="text-xs text-muted-foreground italic">Not yet discussed</span>

    if (typeof val === 'string') return <p className="text-xs text-foreground">{val}</p>
    if (Array.isArray(val)) return (
      <ul className="space-y-0.5">
        {val.map((item: any, i: number) => (
          <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
            <span className="text-primary mt-0.5">-</span>
            <span>{typeof item === 'string' ? item : JSON.stringify(item)}</span>
          </li>
        ))}
      </ul>
    )
    if (typeof val === 'object') {
      return (
        <div className="space-y-1">
          {Object.entries(val).map(([k, v]) => (
            <div key={k}>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase">{k.replace(/_/g, ' ')}: </span>
              <span className="text-xs text-foreground">{typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') : JSON.stringify(v)}</span>
            </div>
          ))}
        </div>
      )
    }
    return <span className="text-xs text-foreground">{String(val)}</span>
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
      {/* Chat Panel */}
      <div className="flex-[3] flex flex-col border-r border-border">
        {/* Chat Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border bg-card">
          <button onClick={() => onNavigate('dashboard')} className="text-muted-foreground hover:text-foreground transition-colors">
            <HiOutlineArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-foreground">{project?.name ?? 'Project'}</h2>
            <p className="text-xs text-muted-foreground">Discovery Phase</p>
          </div>
          <div className="flex items-center gap-2">
            <div className={cn('w-2 h-2 rounded-full', loading ? 'bg-primary animate-pulse' : 'bg-accent')} />
            <span className="text-[10px] text-muted-foreground">{loading ? 'Thinking...' : 'Ready'}</span>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-5">
          <div className="space-y-4 max-w-2xl mx-auto">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mb-4">
                  <HiOutlineChatBubbleLeftRight className="w-8 h-8 text-primary" />
                </div>
                <h3 className="text-base font-semibold text-foreground mb-1">Start Discovery</h3>
                <p className="text-sm text-muted-foreground text-center max-w-sm mb-5">
                  Begin a conversation with the Discovery Agent to define your application requirements.
                </p>
                <Button onClick={handleStartDiscovery} className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20">
                  <HiOutlineRocketLaunch className="w-4 h-4 mr-2" />
                  Start Discovery
                </Button>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn(
                  'max-w-[85%] rounded-2xl px-4 py-3',
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card border border-border'
                )}>
                  {msg.role === 'agent' ? renderMarkdown(msg.content) : <p className="text-sm">{msg.content}</p>}
                  <p className={cn('text-[10px] mt-1.5', msg.role === 'user' ? 'text-primary-foreground/60' : 'text-muted-foreground')}>
                    {(() => { try { return new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } catch { return '' } })()}
                  </p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-2xl px-4 py-3">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Status message */}
        {statusMessage && (
          <div className="px-5 py-2 text-xs text-center text-muted-foreground bg-secondary/50">
            {statusMessage}
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-border bg-card">
          <div className="flex items-center gap-2 max-w-2xl mx-auto">
            <Input
              placeholder="Describe your app idea..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              className="flex-1 bg-secondary border-border rounded-xl"
            />
            <Button
              onClick={() => handleSendMessage(inputValue)}
              disabled={!inputValue.trim() || loading}
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl"
              size="icon"
            >
              <HiOutlinePaperAirplane className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Requirements Brief Panel */}
      <div className="flex-[2] flex flex-col bg-card/50 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Requirements Brief</h3>
          {isBriefComplete && (
            <Badge className="bg-accent text-accent-foreground text-[10px]">Complete</Badge>
          )}
        </div>
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-3">
            {BRIEF_SECTIONS.map(({ key, label, icon: Icon }) => {
              const hasData = brief?.[key] != null
              return (
                <Card key={key} className="bg-card border-border rounded-xl">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-2">
                      {hasData ? (
                        <HiOutlineCheckCircle className="w-4 h-4 text-accent flex-shrink-0" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/40 flex-shrink-0" />
                      )}
                      <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs font-semibold text-foreground">{label}</span>
                    </div>
                    <div className="pl-6">
                      {renderBriefSection(key)}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </ScrollArea>
        {/* Generate PRD Action */}
        <div className="p-4 border-t border-border">
          <Button
            onClick={() => onNavigate('prd-builder')}
            disabled={!isBriefComplete}
            className={cn(
              'w-full rounded-xl',
              isBriefComplete
                ? 'bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg shadow-accent/20'
                : 'bg-muted text-muted-foreground'
            )}
          >
            <HiOutlineDocumentText className="w-4 h-4 mr-2" />
            {isBriefComplete ? 'Generate PRD' : 'Complete discovery to generate PRD'}
          </Button>
        </div>
      </div>
    </div>
  )
}
