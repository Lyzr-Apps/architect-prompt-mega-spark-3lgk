'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { callAIAgent } from '@/lib/aiAgent'
import { HiOutlineArrowLeft } from 'react-icons/hi'
import { HiOutlinePaperAirplane, HiOutlineRocketLaunch, HiOutlineDocumentText, HiOutlineArrowDownTray, HiOutlineCheckCircle, HiOutlineDocumentArrowUp } from 'react-icons/hi2'

const PRD_BUILDER_AGENT_ID = '69a451dfbab6fd30b1396748'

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
  prdSessionId: string
  requirementsBrief: any | null
  prd: any | null
  prdMessages: ChatMessage[]
  iterationNumber: number
  [key: string]: any
}

interface PRDBuilderProps {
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
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{fmtInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{fmtInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{fmtInline(line)}</p>
      })}
    </div>
  )
}

function fmtInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((p, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{p}</strong> : p)
}

function stringifyVal(val: any): string {
  if (typeof val === 'string') return val
  if (Array.isArray(val)) return val.join(', ')
  if (val && typeof val === 'object') return JSON.stringify(val)
  return String(val ?? '')
}

export default function PRDBuilder({ project, onUpdateProject, onNavigate, onSetActiveAgent }: PRDBuilderProps) {
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [updatedSections, setUpdatedSections] = useState<string[]>([])
  const [pushSuccess, setPushSuccess] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const prd = project?.prd ?? null
  const chatMessages = Array.isArray(project?.prdMessages) ? project.prdMessages : []

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages.length])

  useEffect(() => {
    if (updatedSections.length > 0) {
      const t = setTimeout(() => setUpdatedSections([]), 3000)
      return () => clearTimeout(t)
    }
  }, [updatedSections])

  const handleGeneratePRD = async () => {
    setGenerating(true)
    setStatusMessage('Generating PRD...')
    onSetActiveAgent(PRD_BUILDER_AGENT_ID)

    try {
      const briefText = typeof project?.requirementsBrief === 'object'
        ? JSON.stringify(project.requirementsBrief, null, 2)
        : String(project?.requirementsBrief ?? '')
      const message = `Generate a complete PRD from this requirements brief:\n\n${briefText}`

      const result = await callAIAgent(message, PRD_BUILDER_AGENT_ID, {
        session_id: project.prdSessionId,
      })

      if (result.success) {
        const data = result?.response?.result || {}
        const agentMsg = data?.message || result?.response?.message || 'PRD generated.'
        const prdData = data?.prd || null
        const updated = Array.isArray(data?.updated_sections) ? data.updated_sections : []
        const iteration = data?.iteration_number || 1

        const parsedPrd = typeof prdData === 'string' ? (() => { try { return JSON.parse(prdData) } catch { return { raw_content: prdData } } })() : prdData

        const agentChatMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'agent',
          content: typeof agentMsg === 'string' ? agentMsg : JSON.stringify(agentMsg),
          timestamp: new Date().toISOString(),
        }

        onUpdateProject({
          prd: parsedPrd,
          prdMessages: [...chatMessages, agentChatMsg],
          iterationNumber: iteration,
          status: 'prd-draft',
          updatedAt: new Date().toISOString(),
        })
        setUpdatedSections(updated)
        setStatusMessage('PRD generated successfully!')
      } else {
        setStatusMessage('Failed to generate PRD. Please try again.')
      }
    } catch {
      setStatusMessage('Network error generating PRD.')
    } finally {
      setGenerating(false)
      onSetActiveAgent(null)
    }
  }

  const handleFeedback = async (feedback: string) => {
    if (!feedback.trim() || loading) return
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: feedback.trim(),
      timestamp: new Date().toISOString(),
    }
    const updatedChat = [...chatMessages, userMsg]
    onUpdateProject({ prdMessages: updatedChat })
    setInputValue('')
    setLoading(true)
    setStatusMessage('')
    onSetActiveAgent(PRD_BUILDER_AGENT_ID)

    try {
      const result = await callAIAgent(feedback.trim(), PRD_BUILDER_AGENT_ID, {
        session_id: project.prdSessionId,
      })

      if (result.success) {
        const data = result?.response?.result || {}
        const agentMsg = data?.message || result?.response?.message || 'Updated.'
        const prdData = data?.prd || null
        const updated = Array.isArray(data?.updated_sections) ? data.updated_sections : []
        const iteration = data?.iteration_number || (project?.iterationNumber ?? 0) + 1

        const agentChatMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'agent',
          content: typeof agentMsg === 'string' ? agentMsg : JSON.stringify(agentMsg),
          timestamp: new Date().toISOString(),
        }

        const newChat = [...updatedChat, agentChatMsg]
        const updates: Partial<Project> = {
          prdMessages: newChat,
          iterationNumber: iteration,
          updatedAt: new Date().toISOString(),
        }
        if (prdData) {
          updates.prd = typeof prdData === 'string' ? (() => { try { return JSON.parse(prdData) } catch { return { raw_content: prdData } } })() : prdData
        }
        onUpdateProject(updates)
        setUpdatedSections(updated)
      } else {
        const errMsg: ChatMessage = { id: crypto.randomUUID(), role: 'agent', content: 'Failed to process feedback.', timestamp: new Date().toISOString() }
        onUpdateProject({ prdMessages: [...updatedChat, errMsg] })
        setStatusMessage('Error processing feedback.')
      }
    } catch {
      setStatusMessage('Network error.')
    } finally {
      setLoading(false)
      onSetActiveAgent(null)
    }
  }

  const handleExportMarkdown = () => {
    if (!prd) return
    const md = generateMarkdownFromPRD(prd, project?.name ?? 'Project')
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(project?.name ?? 'prd').replace(/\s+/g, '_')}_PRD.md`
    a.click()
    URL.revokeObjectURL(url)
    setStatusMessage('PRD exported as Markdown.')
  }

  const handlePushToAgents = () => {
    onUpdateProject({ status: 'complete', updatedAt: new Date().toISOString() })
    setPushSuccess(true)
    setTimeout(() => setPushSuccess(false), 4000)
  }

  const isSectionHighlighted = (name: string) => updatedSections.some((s) => name.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(name.toLowerCase()))

  const overview = prd?.overview ?? prd?.project_overview ?? null
  const userStories = Array.isArray(prd?.user_stories) ? prd.user_stories : []
  const agentArch = prd?.agent_architecture ?? null
  const workflow = prd?.workflow ?? null
  const integrations = Array.isArray(prd?.integrations) ? prd.integrations : []
  const uiux = prd?.ui_ux ?? null
  const rawContent = prd?.raw_content ?? null

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
      {/* PRD Display Panel */}
      <div className="flex-[3.5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border bg-card">
          <button onClick={() => onNavigate('discovery')} className="text-muted-foreground hover:text-foreground transition-colors">
            <HiOutlineArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-foreground">{project?.name ?? 'Project'} - PRD</h2>
            <p className="text-xs text-muted-foreground">Iteration {project?.iterationNumber ?? 0}</p>
          </div>
          <div className="flex items-center gap-2">
            {prd && (
              <>
                <Button variant="ghost" size="sm" onClick={handleExportMarkdown} className="text-muted-foreground hover:text-foreground rounded-xl text-xs">
                  <HiOutlineArrowDownTray className="w-4 h-4 mr-1" />
                  Export
                </Button>
                <Button size="sm" onClick={handlePushToAgents} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-xl text-xs shadow-lg shadow-accent/20">
                  <HiOutlineDocumentArrowUp className="w-4 h-4 mr-1" />
                  Push to Agents
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Push Success Banner */}
        {pushSuccess && (
          <div className="mx-5 mt-3 flex items-center gap-2 px-4 py-2 bg-accent/20 border border-accent/30 rounded-xl text-xs text-accent">
            <HiOutlineCheckCircle className="w-4 h-4" />
            <span>PRD pushed to agents successfully!</span>
          </div>
        )}

        <ScrollArea className="flex-1 p-5">
          {/* No PRD State */}
          {!prd && !generating && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mb-4">
                <HiOutlineDocumentText className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">Generate PRD</h3>
              <p className="text-sm text-muted-foreground text-center max-w-sm mb-5">
                {project?.requirementsBrief ? 'Your requirements brief is ready. Generate a complete PRD document.' : 'Complete the discovery phase first to generate a PRD.'}
              </p>
              <Button onClick={handleGeneratePRD} disabled={!project?.requirementsBrief} className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20">
                <HiOutlineRocketLaunch className="w-4 h-4 mr-2" />
                Generate PRD
              </Button>
            </div>
          )}

          {/* Generating Skeleton */}
          {generating && (
            <div className="space-y-4 max-w-3xl mx-auto">
              <Skeleton className="h-8 w-64 rounded-xl" />
              <Skeleton className="h-4 w-full rounded-lg" />
              <Skeleton className="h-4 w-3/4 rounded-lg" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-4 w-1/2 rounded-lg" />
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-4 w-2/3 rounded-lg" />
            </div>
          )}

          {/* PRD Content */}
          {prd && !generating && (
            <div className="max-w-3xl mx-auto">
              {rawContent && !overview && !agentArch ? (
                <Card className="bg-card border-border rounded-2xl mb-4">
                  <CardContent className="p-5">{renderMarkdown(typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent, null, 2))}</CardContent>
                </Card>
              ) : (
                <Accordion type="multiple" defaultValue={['overview', 'user-stories', 'agent-arch', 'workflow', 'integrations', 'ui-ux']} className="space-y-3">
                  {/* Overview */}
                  {overview && (
                    <AccordionItem value="overview" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('overview') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">Overview</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-2 text-sm">
                          {typeof overview === 'string' ? renderMarkdown(overview) : (
                            <>
                              {overview?.app_name && <h3 className="text-lg font-bold text-primary">{overview.app_name}</h3>}
                              {overview?.description && <p className="text-foreground">{overview.description}</p>}
                              {overview?.problem_statement && <div className="bg-secondary rounded-xl p-3 mt-2"><span className="text-xs font-semibold text-muted-foreground block mb-1">Problem Statement</span><p className="text-sm text-foreground">{overview.problem_statement}</p></div>}
                              {overview?.target_audience && <div className="bg-secondary rounded-xl p-3"><span className="text-xs font-semibold text-muted-foreground block mb-1">Target Audience</span><p className="text-sm text-foreground">{overview.target_audience}</p></div>}
                              {overview?.value_proposition && <div className="bg-secondary rounded-xl p-3"><span className="text-xs font-semibold text-muted-foreground block mb-1">Value Proposition</span><p className="text-sm text-foreground">{overview.value_proposition}</p></div>}
                            </>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {/* User Stories */}
                  {userStories.length > 0 && (
                    <AccordionItem value="user-stories" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('user_stories') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">User Stories ({userStories.length})</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <ul className="space-y-2">
                          {userStories.map((story: any, i: number) => (
                            <li key={i} className="flex items-start gap-2 text-sm bg-secondary rounded-xl px-3 py-2">
                              <span className="text-primary font-mono text-xs mt-0.5">{i + 1}.</span>
                              <span className="text-foreground">{typeof story === 'string' ? story : JSON.stringify(story)}</span>
                            </li>
                          ))}
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {/* Agent Architecture */}
                  {agentArch && (
                    <AccordionItem value="agent-arch" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('agent_architecture') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">Agent Architecture</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-3">
                          {agentArch?.pattern && <div className="flex items-center gap-2"><Badge className="bg-primary text-primary-foreground text-xs">{agentArch.pattern}</Badge></div>}
                          {agentArch?.reasoning && <p className="text-sm text-foreground">{agentArch.reasoning}</p>}
                          {agentArch?.agent_flow && <p className="text-sm text-muted-foreground">{agentArch.agent_flow}</p>}
                          {Array.isArray(agentArch?.agents_table) && agentArch.agents_table.length > 0 && (
                            <div className="border border-border rounded-xl overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow className="bg-secondary/50">
                                    <TableHead className="text-xs font-semibold">Agent</TableHead>
                                    <TableHead className="text-xs font-semibold">Type</TableHead>
                                    <TableHead className="text-xs font-semibold">Description</TableHead>
                                    <TableHead className="text-xs font-semibold">Model</TableHead>
                                    <TableHead className="text-xs font-semibold">Tools</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {agentArch.agents_table.map((agent: any, idx: number) => (
                                    <TableRow key={idx} className={idx % 2 === 0 ? 'bg-card' : 'bg-secondary/30'}>
                                      <TableCell className="text-xs font-medium text-foreground">{agent?.agent_name ?? 'N/A'}</TableCell>
                                      <TableCell><Badge variant="secondary" className="text-[10px]">{agent?.agent_type ?? 'N/A'}</Badge></TableCell>
                                      <TableCell className="text-xs text-muted-foreground max-w-[200px]">{agent?.description ?? ''}</TableCell>
                                      <TableCell className="text-xs font-mono text-muted-foreground">{agent?.model ?? ''}</TableCell>
                                      <TableCell className="text-xs text-muted-foreground max-w-[150px]">{agent?.tools_data_sources ?? ''}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                          {Array.isArray(agentArch?.agents) && agentArch.agents.length > 0 && !Array.isArray(agentArch?.agents_table) && (
                            <div className="border border-border rounded-xl overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow className="bg-secondary/50">
                                    <TableHead className="text-xs font-semibold">Agent</TableHead>
                                    <TableHead className="text-xs font-semibold">Role</TableHead>
                                    <TableHead className="text-xs font-semibold">Model</TableHead>
                                    <TableHead className="text-xs font-semibold">Tools</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {agentArch.agents.map((agent: any, idx: number) => (
                                    <TableRow key={idx} className={idx % 2 === 0 ? 'bg-card' : 'bg-secondary/30'}>
                                      <TableCell className="text-xs font-medium text-foreground">{agent?.name ?? 'N/A'}</TableCell>
                                      <TableCell className="text-xs text-muted-foreground">{agent?.role ?? ''}</TableCell>
                                      <TableCell className="text-xs font-mono text-muted-foreground">{agent?.model ?? ''}</TableCell>
                                      <TableCell className="text-xs text-muted-foreground">{Array.isArray(agent?.tools) ? agent.tools.join(', ') : ''}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {/* Workflow */}
                  {workflow && (
                    <AccordionItem value="workflow" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('workflow') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">Workflow</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        {typeof workflow === 'string' ? renderMarkdown(workflow) : (
                          <div className="space-y-3">
                            {Array.isArray(workflow?.steps) && workflow.steps.map((step: any, i: number) => (
                              <div key={i} className="flex items-start gap-3 bg-secondary rounded-xl px-3 py-2">
                                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <span className="text-[10px] font-bold text-primary">{i + 1}</span>
                                </div>
                                <span className="text-sm text-foreground">{typeof step === 'string' ? step : JSON.stringify(step)}</span>
                              </div>
                            ))}
                            {workflow?.data_flow && <p className="text-sm text-muted-foreground mt-2">{workflow.data_flow}</p>}
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {/* Integrations */}
                  {integrations.length > 0 && (
                    <AccordionItem value="integrations" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('integrations') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">Integrations ({integrations.length})</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {integrations.map((integ: any, i: number) => (
                            <div key={i} className="bg-secondary rounded-xl px-3 py-2">
                              {typeof integ === 'string' ? (
                                <span className="text-sm text-foreground">{integ}</span>
                              ) : (
                                <>
                                  <span className="text-sm font-medium text-foreground">{integ?.name ?? 'Integration'}</span>
                                  {integ?.usage && <p className="text-xs text-muted-foreground mt-0.5">{integ.usage}</p>}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {/* UI/UX */}
                  {uiux && (
                    <AccordionItem value="ui-ux" className={cn('border rounded-2xl px-1 bg-card', isSectionHighlighted('ui_ux') && 'ring-2 ring-primary/50')}>
                      <AccordionTrigger className="px-4 hover:no-underline text-sm font-semibold">UI/UX Specification</AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        {typeof uiux === 'string' ? renderMarkdown(uiux) : (
                          <div className="space-y-3">
                            {uiux?.app_structure && <div className="bg-secondary rounded-xl p-3"><span className="text-xs font-semibold text-muted-foreground block mb-1">App Structure</span><p className="text-sm text-foreground">{uiux.app_structure}</p></div>}
                            {uiux?.design_system && <div className="bg-secondary rounded-xl p-3"><span className="text-xs font-semibold text-muted-foreground block mb-1">Design System</span><p className="text-sm text-foreground">{uiux.design_system}</p></div>}
                            {Array.isArray(uiux?.screens) && uiux.screens.length > 0 && (
                              <div className="space-y-2">
                                <span className="text-xs font-semibold text-muted-foreground">Screens</span>
                                {uiux.screens.map((screen: any, i: number) => (
                                  <Card key={i} className="bg-secondary border-border rounded-xl">
                                    <CardContent className="p-3">
                                      <span className="text-sm font-medium text-foreground">{screen?.name ?? `Screen ${i + 1}`}</span>
                                      {screen?.purpose && <p className="text-xs text-muted-foreground mt-0.5">{screen.purpose}</p>}
                                      {screen?.layout && <p className="text-xs text-muted-foreground">{screen.layout}</p>}
                                      {Array.isArray(screen?.components) && <p className="text-xs text-muted-foreground mt-1">Components: {screen.components.join(', ')}</p>}
                                      {Array.isArray(screen?.key_features) && <p className="text-xs text-muted-foreground">Features: {screen.key_features.join(', ')}</p>}
                                    </CardContent>
                                  </Card>
                                ))}
                              </div>
                            )}
                            {uiux?.user_journey && <div className="bg-secondary rounded-xl p-3"><span className="text-xs font-semibold text-muted-foreground block mb-1">User Journey</span><p className="text-sm text-foreground">{uiux.user_journey}</p></div>}
                            {uiux?.states && (
                              <div className="bg-secondary rounded-xl p-3">
                                <span className="text-xs font-semibold text-muted-foreground block mb-1">UI States</span>
                                <div className="grid grid-cols-2 gap-2 mt-1">
                                  {Object.entries(uiux.states).map(([k, v]) => (
                                    <div key={k}><span className="text-[10px] font-semibold text-muted-foreground uppercase">{k}:</span> <span className="text-xs text-foreground">{stringifyVal(v)}</span></div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  )}
                </Accordion>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Status */}
        {statusMessage && (
          <div className="px-5 py-2 text-xs text-center text-muted-foreground bg-secondary/50">{statusMessage}</div>
        )}
      </div>

      {/* Feedback Chat Panel */}
      <div className="flex-[2] flex flex-col border-l border-border bg-card/50 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Feedback & Iterations</h3>
          {(project?.iterationNumber ?? 0) > 0 && (
            <Badge variant="secondary" className="text-[10px]">v{project?.iterationNumber ?? 0}</Badge>
          )}
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-3">
            {chatMessages.length === 0 && (
              <div className="text-center py-8">
                <HiOutlinePaperAirplane className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">{prd ? 'Send feedback to refine the PRD' : 'Generate a PRD first, then provide feedback'}</p>
              </div>
            )}
            {chatMessages.map((msg) => (
              <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn(
                  'max-w-[90%] rounded-2xl px-3 py-2',
                  msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'
                )}>
                  {msg.role === 'agent' ? renderMarkdown(msg.content) : <p className="text-xs">{msg.content}</p>}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-2xl px-3 py-2">
                  <div className="flex gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-2">
            <Input
              placeholder="Suggest changes..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleFeedback(inputValue) } }}
              disabled={loading || !prd}
              className="flex-1 bg-secondary border-border rounded-xl text-sm"
            />
            <Button
              onClick={() => handleFeedback(inputValue)}
              disabled={!inputValue.trim() || loading || !prd}
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl"
              size="icon"
            >
              <HiOutlinePaperAirplane className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function generateMarkdownFromPRD(prd: any, projectName: string): string {
  const lines: string[] = [`# ${projectName} - Product Requirements Document\n`]
  const overview = prd?.overview ?? prd?.project_overview
  if (overview) {
    lines.push('## Overview\n')
    if (typeof overview === 'string') { lines.push(overview + '\n') }
    else {
      if (overview?.app_name) lines.push(`**App Name:** ${overview.app_name}\n`)
      if (overview?.description) lines.push(`${overview.description}\n`)
      if (overview?.problem_statement) lines.push(`**Problem:** ${overview.problem_statement}\n`)
      if (overview?.target_audience) lines.push(`**Audience:** ${overview.target_audience}\n`)
      if (overview?.value_proposition) lines.push(`**Value:** ${overview.value_proposition}\n`)
    }
  }
  const stories = Array.isArray(prd?.user_stories) ? prd.user_stories : []
  if (stories.length > 0) {
    lines.push('## User Stories\n')
    stories.forEach((s: any, i: number) => lines.push(`${i + 1}. ${typeof s === 'string' ? s : JSON.stringify(s)}`))
    lines.push('')
  }
  const arch = prd?.agent_architecture
  if (arch) {
    lines.push('## Agent Architecture\n')
    if (arch?.pattern) lines.push(`**Pattern:** ${arch.pattern}\n`)
    if (arch?.reasoning) lines.push(`${arch.reasoning}\n`)
    if (Array.isArray(arch?.agents_table)) {
      lines.push('| Agent | Type | Description | Model |')
      lines.push('|-------|------|-------------|-------|')
      arch.agents_table.forEach((a: any) => lines.push(`| ${a?.agent_name ?? ''} | ${a?.agent_type ?? ''} | ${a?.description ?? ''} | ${a?.model ?? ''} |`))
      lines.push('')
    }
  }
  if (prd?.raw_content) lines.push(typeof prd.raw_content === 'string' ? prd.raw_content : JSON.stringify(prd.raw_content, null, 2))
  return lines.join('\n')
}
