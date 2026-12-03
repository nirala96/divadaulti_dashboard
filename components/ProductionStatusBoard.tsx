"use client"

import { SkuBadge } from "@/components/SkuBadge"
import { StageDelayMarker } from "@/components/StageDelayMarker"
import { useStickyHeaderFallback } from "@/lib/useStickyHeaderFallback"
import { getStageTiming, STAGE_COLUMN_KEY, withStageChange } from "@/lib/stagePlan"
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { compressImage } from "@/lib/imageUtils"
import {
  getDesignsWithClients,
  getCompletedDesignSummaryByClient,
  hideCompletedDesignFromDashboard,
  updateDesignStageStatus,
  updateDesignStatus,
  updateDesignPriority,
  updateDesignCompletedQuantity,
  updateDesignDispatchDate,
  updateDesignNotes,
  updateDesignPrice,
  updateDesignDetails,
  updateDesignOrder,
  updateDesignImages,
  updateClientOrder,
  updateClientMerchandiser,
  holdClient,
  addDesign,
  deleteDesign,
  completeDesign,
  calculateTimeline,
  type Design
} from "@/lib/actions"
import { KARIGAAR_NAMES } from "@/lib/employees"
import { ImagePreviewDialog } from "@/components/ImagePreviewDialog"
import { MerchandiserTag } from "@/components/MerchandiserTag"
import { ClientTagBadge } from "@/components/ClientTagBadge"
import { CLIENT_TAGS } from "@/lib/clientTags"
import { getClientTagColor } from "@/lib/clientTagColors"
import { EditMerchandiserDialog } from "@/components/EditMerchandiserDialog"
import { useMerchandiserNames } from "@/lib/useMerchandiserNames"
import { formatDisplayDate } from "@/lib/timeline"
import { toISTDateOnly } from "@/lib/scheduler"

type DesignStatus = string
type DesignType = 'Sampling' | 'Production'
type StageState = 'vacant' | 'not-needed' | 'in-progress' | 'completed'

// Helper function to upload images via API
async function uploadImagesToCloudinary(files: File[]): Promise<string[]> {
  const formData = new FormData()
  files.forEach(file => formData.append('files', file))
  
  const response = await fetch('/api/upload', {
    method: 'POST',
    body: formData
  })
  
  if (!response.ok) {
    throw new Error('Failed to upload images')
  }
  
  const data = await response.json()
  return data.urls
}
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ChevronDown, ChevronRight, Package2, X, ImageIcon, FileText, CheckCircle2, Trash2, Plus, Pencil, Upload, Star, Link2, PauseCircle, Clock, IndianRupee, ClipboardPaste, Tag, GripVertical, Calendar, Lock, Printer } from "lucide-react"
import { printConsultationSheet, preloadConsultationImage } from "@/lib/consultationSheet"
import Image from "next/image"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

// Dates from server actions may arrive as Date instances rather than
// strings, so always coerce before doing string/date operations.
function toMonthKey(value: string | Date): string {
  const d = new Date(value)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  })
}

// Image Carousel Component with Hover Cycling
function ImageCarousel({ 
  images, 
  title, 
  designId,
  onImageClick,
  onImagesUpdate 
}: { 
  images: string[]; 
  title: string;
  designId: string;
  onImageClick: (url: string) => void;
  onImagesUpdate: (newImages: string[]) => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isHovering, setIsHovering] = useState(false)
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    if (!isHovering || images.length <= 1) return

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length)
    }, 800) // Change image every 800ms on hover

    return () => clearInterval(interval)
  }, [isHovering, images.length])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    try {
      const fileArray = Array.from(files)
      const uploadedUrls = await uploadImagesToCloudinary(fileArray)

      // Add NEW images FIRST, then existing ones
      const newImages = [...uploadedUrls, ...images]
      onImagesUpdate(newImages)
    } catch (error) {
      console.error('Error uploading images:', error)
      alert('Failed to upload images')
    }
  }

  if (imageError) {
    return (
      <div className="relative group">
        <div className="w-12 h-12 flex-shrink-0 bg-red-100 rounded flex items-center justify-center">
          <ImageIcon className="h-5 w-5 text-red-400" />
        </div>
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          id={`upload-replace-${designId}`}
          onChange={handleImageUpload}
        />
        <label
          htmlFor={`upload-replace-${designId}`}
          className="absolute inset-0 flex items-center justify-center bg-blue-500 bg-opacity-0 group-hover:bg-opacity-80 transition-all cursor-pointer rounded"
          title="Image unavailable - upload new"
        >
          <Upload className="h-5 w-5 text-white opacity-0 group-hover:opacity-100" />
        </label>
      </div>
    )
  }

  return (
    <div className="relative group">
      <div 
        className="relative w-12 h-12 flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity rounded overflow-hidden"
        onClick={() => onImageClick(images[currentIndex])}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => {
          setIsHovering(false)
          setCurrentIndex(0)
        }}
      >
        <Image
          src={images[currentIndex]}
          alt={title}
          fill
          className="object-cover"
          sizes="48px"
          unoptimized
          onError={() => setImageError(true)}
        />
        {images.length > 1 && (
          <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-[10px] px-1 text-center">
            {currentIndex + 1}/{images.length}
          </div>
        )}
      </div>
      <input
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        id={`upload-add-${designId}`}
        onChange={handleImageUpload}
      />
      <label
        htmlFor={`upload-add-${designId}`}
        className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-blue-600 shadow-lg"
        title="Add more images"
      >
        <Plus className="h-3 w-3 text-white" />
      </label>
    </div>
  )
}

const STAGES: DesignStatus[] = [
  'Consultation',
  'Fabric Finalize',
  'Dye',
  'Print',
  'Pattern',
  'Embroidery',
  'Cutting',
  'Stitching',
  'Finishing'
]

// Consultation (requirement gathering + design consultation with the
// client) gates everything else - no other stage can start until it's
// cleared, and marking it complete requires a merchandiser and a fixed
// delivery date to be set first.
const isStageCleared = (state: string | undefined) => state === 'completed' || state === 'not-needed'
const isConsultationDone = (design: { stage_status?: Record<string, string> }) =>
  isStageCleared(design.stage_status?.['Consultation'])

const STAGE_COLORS: Record<DesignStatus, string> = {
  'Consultation': 'bg-indigo-100 text-indigo-800',
  'Fabric Finalize': 'bg-slate-100 text-slate-800',
  'Dye': 'bg-rose-100 text-rose-800',
  'Print': 'bg-lime-100 text-lime-800',
  'Pattern': 'bg-blue-100 text-blue-800',
  'Embroidery': 'bg-violet-100 text-violet-800',
  'Cutting': 'bg-orange-100 text-orange-800',
  'Stitching': 'bg-pink-100 text-pink-800',
  'Finishing': 'bg-cyan-100 text-cyan-800',
}

const computeMidpointPriority = (above: number | null, below: number | null) => {
  if (above !== null && below !== null) {
    return (above + below) / 2
  }
  if (above === null && below !== null) {
    return below - 1
  }
  if (above !== null && below === null) {
    return above + 1
  }
  return 0
}

// Days since this design was added to the dashboard (not the scheduled/queued
// start_date, which can sit in the future while waiting in the queue).
const daysInProduction = (createdAt: string | undefined): number => {
  if (!createdAt) return 0
  const created = new Date(createdAt)
  const now = new Date()
  const diffMs = now.getTime() - created.getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount)
}

type DesignWithClient = Design & {
  client_name?: string
  client_id?: string
}

type ClientGroup = {
  client_id: string
  client_name: string
  merchandiser: string | null
  tag?: string | null
  designs: DesignWithClient[]
  isExpanded: boolean
  display_order: number | null
  completed_count: number
  completed_thumbnails: { id: string; url: string }[]
}

interface ProductionStatusBoardProps {
  filter?: DesignType | 'All'
}

// Header cells stay pinned while scrolling; the bottom shadow replaces the
// thead border/shadow, which doesn't move with sticky cells.
const STICKY_TH = 'sticky -top-8 z-30 shadow-[0_2px_4px_-1px_rgba(0,0,0,0.1),0_1px_0_0_rgb(229,231,235)]'

export function ProductionStatusBoard({ filter = 'All' }: ProductionStatusBoardProps) {
  const { merchandiserNames } = useMerchandiserNames()
  const tableRef = useRef<HTMLTableElement>(null)
  const [clientGroups, setClientGroups] = useState<ClientGroup[]>([])
  const [completedTotal, setCompletedTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  useStickyHeaderFallback(tableRef, !loading)
  const [activeFilter, setActiveFilter] = useState<DesignType | 'All'>(filter)
  const [activeStageFilter, setActiveStageFilter] = useState<DesignStatus | null>(null)
  const [activeMerchandiserFilter, setActiveMerchandiserFilter] = useState<string | null>(null)
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null)
  const [activeMonthFilter, setActiveMonthFilter] = useState<string | null>(null)
  const [monthOptions, setMonthOptions] = useState<string[]>([])
  const [editingMerchandiserFor, setEditingMerchandiserFor] = useState<{ id: string, name: string, merchandiser: string | null } | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [editingDesign, setEditingDesign] = useState<DesignWithClient | null>(null)
  const [notesValue, setNotesValue] = useState("")
  const [priceValue, setPriceValue] = useState("")
  const [titleValue, setTitleValue] = useState("")
  const [typeValue, setTypeValue] = useState<DesignType>("Sampling")
  const [quantityValue, setQuantityValue] = useState(1)
  const [completedQtyValue, setCompletedQtyValue] = useState(0)
  const [dispatchDateValue, setDispatchDateValue] = useState("")
  const [savingNotes, setSavingNotes] = useState(false)
  const [confirmComplete, setConfirmComplete] = useState<DesignWithClient | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<DesignWithClient | null>(null)
  const [addingForClient, setAddingForClient] = useState<{ id: string, name: string } | null>(null)
  const [reindexingClients, setReindexingClients] = useState(false)
  const autoReindexedRef = useRef(false)
  const [newDesignForm, setNewDesignForm] = useState({
    title: "",
    type: "Sampling" as DesignType,
    quantity: 1,
    status: "Consultation" as DesignStatus,
    notes: "",
    price: "",
  })
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [editImageFiles, setEditImageFiles] = useState<File[]>([])
  const [editImagePreviews, setEditImagePreviews] = useState<string[]>([])
  const [savingDesign, setSavingDesign] = useState(false)
  const [draggedClientId, setDraggedClientId] = useState<string | null>(null)
  const [draggedDesignId, setDraggedDesignId] = useState<string | null>(null)
  const [dragOverClientId, setDragOverClientId] = useState<string | null>(null)
  const [dragOverDesignId, setDragOverDesignId] = useState<string | null>(null)
  const [stitchingPrompt, setStitchingPrompt] = useState<{ designId: string, stage: DesignStatus } | null>(null)
  const [selectedKarigaar, setSelectedKarigaar] = useState("")
  const [consultationPrompt, setConsultationPrompt] = useState<{ designId: string, clientId: string, stage: DesignStatus } | null>(null)
  const [consultationMerchandiser, setConsultationMerchandiser] = useState("")
  const [consultationDeliveryDate, setConsultationDeliveryDate] = useState("")
  const [consultationRequirements, setConsultationRequirements] = useState({
    pattern: null as "yes" | "no" | null,
    dye: null as "yes" | "no" | null,
    print: null as "yes" | "no" | null,
    embroidery: null as "yes" | "no" | null,
  })

  const sortDesignsForDisplay = useCallback((designs: DesignWithClient[]) => {
    return [...designs].sort((a, b) => {
      const aPriority = a.is_priority ? 1 : 0
      const bPriority = b.is_priority ? 1 : 0
      if (aPriority !== bPriority) return bPriority - aPriority

      const orderA = a.display_order ?? 999999
      const orderB = b.display_order ?? 999999
      return orderA - orderB
    })
  }, [])

  const updateLocalDesignState = useCallback((designId: string, updater: (design: DesignWithClient) => DesignWithClient) => {
    setClientGroups(prevGroups =>
      prevGroups
        .map(group => ({
          ...group,
          designs: group.designs.map(d => (d.id === designId ? updater(d) : d))
        }))
        .filter(group => group.designs.length > 0)
    )
  }, [])

  const removeDesignFromLocalState = useCallback((designId: string) => {
    setClientGroups(prevGroups =>
      prevGroups
        .map(group => ({
          ...group,
          designs: group.designs.filter(d => d.id !== designId)
        }))
        .filter(group => group.designs.length > 0)
    )
  }, [])

  const isDesignCompleted = useCallback((design: DesignWithClient): boolean => {
    if (!design.stage_status) return false
    // Check if all stages are marked as 'completed'
    return STAGES.every(stage => design.stage_status?.[stage] === 'completed')
  }, [])

  const needsClientReindex = (groups: ClientGroup[]) => {
    const seen = new Set<number>()
    for (const group of groups) {
      if (group.display_order === null || Number.isNaN(group.display_order)) {
        return true
      }
      if (seen.has(group.display_order)) {
        return true
      }
      seen.add(group.display_order)
    }
    return false
  }

  const applyClientReindex = async (orderedGroups: ClientGroup[], silent: boolean) => {
    if (reindexingClients) return null
    setReindexingClients(true)
    try {
      // Update client display orders using server action
      await Promise.all(
        orderedGroups.map((group, index) =>
          updateClientOrder(group.client_id, index)
        )
      )

      return orderedGroups.map((group, index) => ({ ...group, display_order: index }))
    } catch (error) {
      console.error('❌ Error reindexing client order:', error)
      if (!silent) {
        alert('Failed to reindex client order. Please try again.')
      }
      return null
    } finally {
      setReindexingClients(false)
    }
  }

  const handleUpdateDesignImages = async (designId: string, newImages: string[]) => {
    updateLocalDesignState(designId, design => ({ ...design, images: newImages }))

    try {
      await updateDesignImages(designId, newImages)
    } catch (error) {
      console.error('Error updating design images:', error)
      alert('Failed to update images')
    }
  }

  const handleImageUploadForDesign = async (designId: string, files: FileList | null) => {
    if (!files || files.length === 0) return

    try {
      const fileArray = Array.from(files)
      const uploadedUrls = await uploadImagesToCloudinary(fileArray)

      // Update design with new images locally and in the backend
      updateLocalDesignState(designId, design => ({ ...design, images: uploadedUrls }))
      await updateDesignImages(designId, uploadedUrls)
    } catch (error) {
      console.error('Error uploading images:', error)
      alert('Failed to upload images')
    }
  }

  const processDesigns = useCallback(async (
    designsData: Design[],
    dispatchedSummary: Record<string, { count: number; thumbnails: { id: string; url: string }[] }>
  ) => {
    // Transform data to include client name and id
    const designsWithClients: DesignWithClient[] = (designsData || []).map((design: any) => ({
      ...design,
      client_name: design.client_name || 'Unknown Client',
      client_id: design.client_id
    }))

    // Months present in the current (unfiltered by type/month) data set,
    // for the "Added in" dropdown - always reflects the full data set
    // regardless of which month is currently selected.
    const months = new Set<string>()
    designsWithClients.forEach(d => { if (d.created_at) months.add(toMonthKey(d.created_at)) })
    setMonthOptions(Array.from(months).sort((a, b) => b.localeCompare(a)))

    // Apply type filter
    let filteredDesigns = activeFilter === 'All'
      ? designsWithClients
      : designsWithClients.filter(d => d.type === activeFilter)

    // Apply "added in" month filter
    if (activeMonthFilter) {
      filteredDesigns = filteredDesigns.filter(d => d.created_at && toMonthKey(d.created_at) === activeMonthFilter)
    }

    // Apply stage filter (show only designs where stage is vacant or in-progress)
    if (activeStageFilter) {
      filteredDesigns = filteredDesigns.filter(d => {
        const stageState = d.stage_status?.[activeStageFilter] || 'vacant'
        return stageState === 'vacant' || stageState === 'in-progress'
      })
    }

    // Group by client
    const groupedByClient: Record<string, DesignWithClient[]> = {}
    filteredDesigns.forEach(design => {
      const clientId = design.client_id || 'unknown'
      if (!groupedByClient[clientId]) {
        groupedByClient[clientId] = []
      }
      groupedByClient[clientId].push(design)
    })

    // Sort designs within each client group by priority, then display_order
    // Designs that naturally reached all-stages-completed but haven't been
    // dispatched yet still count as "completed" for the header badge, even
    // though they haven't moved to the Completed Orders page.
    const naturallyCompletedCounts: Record<string, number> = {}
    const naturallyCompletedThumbnails: Record<string, { id: string; url: string }[]> = {}
    Object.keys(groupedByClient).forEach(clientId => {
      const naturallyCompleted = groupedByClient[clientId]
        .filter(d => isDesignCompleted(d) && !d.hidden_from_dashboard)
      naturallyCompletedCounts[clientId] = naturallyCompleted.length
      naturallyCompletedThumbnails[clientId] = naturallyCompleted
        .filter(d => !!d.images?.[0])
        .map(d => ({ id: d.id, url: d.images![0] }))

      // Filter out completed designs - they now appear in separate Completed Orders page
      groupedByClient[clientId] = groupedByClient[clientId].filter(d => !isDesignCompleted(d))

      groupedByClient[clientId].sort((a, b) => {
        // Priority designs first
        const aPriority = a.is_priority ? 1 : 0
        const bPriority = b.is_priority ? 1 : 0
        if (aPriority !== bPriority) return bPriority - aPriority
        
        // Then by display_order
        const orderA = a.display_order ?? 999999
        const orderB = b.display_order ?? 999999
        return orderA - orderB
      })
    })

    // Total completed count across ALL clients (not just ones still shown on
    // the board) - a client whose last design just got completed drops off
    // `groups` entirely, so this has to be summed independently of that.
    const totalNaturallyCompleted = Object.values(naturallyCompletedCounts).reduce((sum, n) => sum + n, 0)
    const totalDispatched = Object.values(dispatchedSummary).reduce((sum, s) => sum + s.count, 0)
    setCompletedTotal(totalNaturallyCompleted + totalDispatched)

    // Create client groups using the designs data
    const groups: ClientGroup[] = []
    
    // Get unique clients from designs
    const clientMap = new Map<string, { name: string, display_order: number | null, merchandiser: string | null, tag?: string | null }>()
    designsWithClients.forEach(design => {
      if (!clientMap.has(design.client_id)) {
        clientMap.set(design.client_id, {
          name: design.client_name || 'Unknown Client',
          display_order: design.client_display_order ?? null,
          merchandiser: design.client_merchandiser ?? null,
          tag: design.client_tag ?? null
        })
      }
    })

    // Build groups from filtered designs
    clientMap.forEach((client, clientId) => {
      const clientDesigns = groupedByClient[clientId]
      if (clientDesigns && clientDesigns.length > 0) {
        groups.push({
          client_id: clientId,
          client_name: client.name,
          merchandiser: client.merchandiser,
          tag: client.tag ?? null,
          designs: clientDesigns,
          isExpanded: true,
          display_order: client.display_order,
          completed_count: (dispatchedSummary[clientId]?.count || 0) + (naturallyCompletedCounts[clientId] || 0),
          completed_thumbnails: [
            ...(naturallyCompletedThumbnails[clientId] || []),
            ...(dispatchedSummary[clientId]?.thumbnails || [])
          ]
        })
      }
    })
    
    const shouldAutoReindex =
      !autoReindexedRef.current &&
      activeFilter === 'All' &&
      !activeStageFilter &&
      needsClientReindex(groups)

    if (shouldAutoReindex) {
      autoReindexedRef.current = true
      const updatedGroups = await applyClientReindex(groups, true)
      if (updatedGroups) {
        setClientGroups(updatedGroups)
        return
      }
    }

    setClientGroups(groups)
  }, [activeFilter, activeMonthFilter, activeStageFilter, isDesignCompleted])

  const fetchDesigns = useCallback(async () => {
    setLoading(true)
    try {
      // Fetch active designs plus per-client completed-design summary (count
      // + thumbnails, for the "N completed" badge) using server actions
      const [designsData, completedSummaryData] = await Promise.all([
        getDesignsWithClients(),
        getCompletedDesignSummaryByClient(activeFilter === 'All' ? undefined : activeFilter)
      ])
      const dispatchedSummary: Record<string, { count: number; thumbnails: { id: string; url: string }[] }> = {}
      completedSummaryData.forEach(row => {
        dispatchedSummary[row.client_id] = {
          count: row.count,
          thumbnails: row.thumbnails.filter((t): t is { id: string; url: string } => !!t.url)
        }
      })
      await processDesigns(designsData, dispatchedSummary)
    } catch (error) {
      console.error('Error fetching designs:', error)
    } finally {
      setLoading(false)
    }
  }, [processDesigns, activeFilter])

  useEffect(() => {
    console.log('🔄 Fetching designs for filter:', activeFilter, activeStageFilter, activeMonthFilter)
    fetchDesigns()
  }, [activeFilter, activeStageFilter, activeMonthFilter, fetchDesigns])

  // Let users paste a screenshot/copied image (Ctrl+V) directly into
  // whichever image dialog is currently open, instead of only being able to
  // pick files from the gallery. Only intercepts when the clipboard
  // actually contains image data.
  useEffect(() => {
    if (!addingForClient) return
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const files: File[] = []
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (files.length > 0) {
        e.preventDefault()
        addNewDesignImageFiles(files)
      }
    }
    document.addEventListener('paste', handlePaste)
    return () => document.removeEventListener('paste', handlePaste)
  }, [addingForClient])

  useEffect(() => {
    if (!editingDesign) return
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const files: File[] = []
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (files.length > 0) {
        e.preventDefault()
        addEditImageFiles(files)
      }
    }
    document.addEventListener('paste', handlePaste)
    return () => document.removeEventListener('paste', handlePaste)
  }, [editingDesign])

  const toggleClientExpansion = (clientId: string) => {
    setClientGroups(prev =>
      prev.map(group =>
        group.client_id === clientId
          ? { ...group, isExpanded: !group.isExpanded }
          : group
      )
    )
  }

  const collapseAllClients = () => {
    setClientGroups(prev =>
      prev.map(group => ({ ...group, isExpanded: false }))
    )
  }

  const handleHoldClient = async (clientId: string, clientName: string) => {
    if (!confirm(`Mark "${clientName}" as unresponsive and move to hold? All designs for this client will move to the On Hold page.`)) {
      return
    }

    setClientGroups(prevGroups =>
      prevGroups
        .map(group => (group.client_id === clientId ? { ...group, designs: [] } : group))
        .filter(group => group.designs.length > 0)
    )

    try {
      await holdClient(clientId)
    } catch (error: any) {
      console.error('Error holding client:', error)
      alert('Failed to hold client: ' + error.message)
    }
  }

  const updateDesignStatusLocal = async (designId: string, newStatus: DesignStatus) => {
    if (newStatus === 'Dispatch') {
      removeDesignFromLocalState(designId)
    } else {
      updateLocalDesignState(designId, design => ({ ...design, status: newStatus }))
    }

    try {
      await updateDesignStatus(designId, newStatus)
    } catch (error: any) {
      alert('Error updating status: ' + error.message)
    }
  }

  const updateStageStatus = async (designId: string, stage: DesignStatus, newState: StageState) => {
    setClientGroups(prevGroups =>
      prevGroups.map(group => ({
        ...group,
        designs: group.designs.map(d =>
          d.id === designId
            ? withStageChange(d, stage, newState)
            : d
        )
      }))
    )

    try {
      await updateDesignStageStatus(designId, stage, newState)
    } catch (error: any) {
      console.error('Error updating stage status:', error)
      alert('Failed to update stage status: ' + error.message)
    }
  }

  const requestStitchingComplete = (design: DesignWithClient, stage: DesignStatus) => {
    setSelectedKarigaar("")
    setStitchingPrompt({ designId: design.id, stage })
  }

  const confirmStitchingComplete = async () => {
    if (!stitchingPrompt || !selectedKarigaar) return
    const { designId, stage } = stitchingPrompt

    updateLocalDesignState(designId, design => ({
      ...design,
      ...withStageChange(design, stage, 'completed')
    }))
    setStitchingPrompt(null)

    try {
      await updateDesignStageStatus(designId, stage, 'completed', selectedKarigaar)
    } catch (error: any) {
      console.error('Error marking stitching complete:', error)
      alert('Failed to mark stitching complete: ' + error.message)
    }
  }

  const requestConsultationComplete = (design: DesignWithClient, stage: DesignStatus) => {
    setConsultationMerchandiser(design.client_merchandiser || "")
    setConsultationDeliveryDate(design.dispatch_date ? design.dispatch_date.split("T")[0] : "")
    setConsultationRequirements({
      pattern: design.stage_status?.Pattern === 'not-needed' ? 'no' : (design.stage_status?.Pattern ? 'yes' : null),
      dye: design.stage_status?.Dye === 'not-needed' ? 'no' : (design.stage_status?.Dye ? 'yes' : null),
      print: design.stage_status?.Print === 'not-needed' ? 'no' : (design.stage_status?.Print ? 'yes' : null),
      embroidery: design.stage_status?.Embroidery === 'not-needed' ? 'no' : (design.stage_status?.Embroidery ? 'yes' : null),
    })
    setConsultationPrompt({ designId: design.id, clientId: design.client_id!, stage })
  }

  const confirmConsultationComplete = async () => {
    if (!consultationPrompt || !consultationMerchandiser || !consultationDeliveryDate) return
    if (Object.values(consultationRequirements).some((value) => value === null)) return

    const { designId, clientId, stage } = consultationPrompt
    const nextStages = {
      Pattern: consultationRequirements.pattern === 'yes' ? 'vacant' : 'not-needed',
      Dye: consultationRequirements.dye === 'yes' ? 'vacant' : 'not-needed',
      Print: consultationRequirements.print === 'yes' ? 'vacant' : 'not-needed',
      Embroidery: consultationRequirements.embroidery === 'yes' ? 'vacant' : 'not-needed',
    }

    updateLocalDesignState(designId, design => ({
      ...withStageChange(design, stage, 'completed'),
      client_merchandiser: consultationMerchandiser,
      dispatch_date: consultationDeliveryDate,
      stage_status: { ...(design.stage_status || {}), Consultation: 'completed', ...nextStages },
    }))
    handleMerchandiserSaved(clientId, consultationMerchandiser)
    setConsultationPrompt(null)
    setConsultationRequirements({ pattern: null, dye: null, print: null, embroidery: null })

    try {
      await Promise.all([
        updateClientMerchandiser(clientId, consultationMerchandiser),
        updateDesignDispatchDate(designId, consultationDeliveryDate),
        updateDesignStageStatus(designId, stage, 'completed'),
        updateDesignStageStatus(designId, 'Pattern', nextStages.Pattern),
        updateDesignStageStatus(designId, 'Dye', nextStages.Dye),
        updateDesignStageStatus(designId, 'Print', nextStages.Print),
        updateDesignStageStatus(designId, 'Embroidery', nextStages.Embroidery),
      ])
    } catch (error: any) {
      console.error('Error completing consultation:', error)
      alert('Failed to mark consultation complete: ' + error.message)
    }
  }

  const togglePriority = async (designId: string, currentPriority: boolean) => {
    const newPriority = !currentPriority

    setClientGroups(prevGroups =>
      prevGroups.map(group => ({
        ...group,
        designs: sortDesignsForDisplay(group.designs.map(design =>
          design.id === designId ? { ...design, is_priority: newPriority } : design
        ))
      }))
    )

    try {
      await updateDesignPriority(designId, newPriority)
    } catch (error: any) {
      console.error('Error toggling priority:', error)
      alert('Failed to toggle priority: ' + error.message)
    }
  }

  const openNotesModal = (design: DesignWithClient) => {
    setEditingDesign(design)
    setNotesValue(design.notes || "")
    setPriceValue(design.price != null ? String(design.price) : "")
    setTitleValue(design.title)
    setTypeValue(design.type)
    setQuantityValue(design.quantity)
    setCompletedQtyValue(design.completed_quantity || 0)
    setDispatchDateValue(design.dispatch_date ? design.dispatch_date.split("T")[0] : "")
    setEditImageFiles([])
    setEditImagePreviews([])
  }

  const closeNotesModal = () => {
    setEditingDesign(null)
    setNotesValue("")
    setPriceValue("")
    setTitleValue("")
    setTypeValue("Sampling")
    setQuantityValue(1)
    setCompletedQtyValue(0)
    setDispatchDateValue("")
    setEditImageFiles([])
    setEditImagePreviews([])
  }

  const addEditImageFiles = (files: File[]) => {
    if (files.length === 0) return
    setEditImageFiles(prev => [...prev, ...files])

    // Generate previews
    files.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setEditImagePreviews(prev => [...prev, reader.result as string])
      }
      reader.readAsDataURL(file)
    })
  }

  const handleEditImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    addEditImageFiles(Array.from(e.target.files || []))
  }

  const removeEditImage = (index: number) => {
    setEditImageFiles(prev => prev.filter((_, i) => i !== index))
    setEditImagePreviews(prev => prev.filter((_, i) => i !== index))
  }

  const saveNotes = async () => {
    if (!editingDesign) return
    if (!titleValue.trim()) {
      alert("Design title cannot be empty")
      return
    }

    setSavingNotes(true)
    try {
      // Upload new images if any
      const newImageUrls: string[] = []
      if (editImageFiles.length > 0) {
        const uploadedUrls = await uploadImagesToCloudinary(editImageFiles)
        newImageUrls.push(...uploadedUrls)
      }

      // Combine images - NEW images FIRST, then existing ones
      const existingImages = editingDesign.images || []
      const allImages = [...newImageUrls, ...existingImages]

      const newPrice = priceValue.trim() === "" ? null : parseFloat(priceValue)
      const trimmedTitle = titleValue.trim()
      const newQuantity = typeValue === 'Sampling' ? 1 : quantityValue
      const newCompletedQty = Math.max(0, Math.min(completedQtyValue, newQuantity))
      const newDispatchDate = dispatchDateValue || null

      updateLocalDesignState(editingDesign.id, design => ({
        ...design,
        notes: notesValue,
        images: allImages,
        price: newPrice,
        title: trimmedTitle,
        type: typeValue,
        quantity: newQuantity,
        completed_quantity: newCompletedQty,
        dispatch_date: newDispatchDate
      }))

      await updateDesignNotes(editingDesign.id, notesValue, allImages)
      if (newPrice !== editingDesign.price) {
        await updateDesignPrice(editingDesign.id, newPrice)
      }
      if (
        trimmedTitle !== editingDesign.title ||
        typeValue !== editingDesign.type ||
        newQuantity !== editingDesign.quantity
      ) {
        await updateDesignDetails(editingDesign.id, {
          title: trimmedTitle,
          type: typeValue,
          quantity: newQuantity
        })
      }
      if (newCompletedQty !== (editingDesign.completed_quantity || 0)) {
        await updateDesignCompletedQuantity(editingDesign.id, newCompletedQty)
      }
      if (newDispatchDate !== (editingDesign.dispatch_date || null)) {
        await updateDesignDispatchDate(editingDesign.id, newDispatchDate)
      }

      closeNotesModal()
    } catch (error: any) {
      console.error('Error saving:', error)
      alert('Failed to save: ' + error.message)
    } finally {
      setSavingNotes(false)
    }
  }

  const handleCompleteDesign = async () => {
    if (!confirmComplete) return

    const { id: designId, client_id: clientId, images, type: designType } = confirmComplete
    const thumbnail = images?.[0]

    if (activeFilter === 'All' || designType === activeFilter) {
      setCompletedTotal(prev => prev + 1)
    }

    // Drop the design from its client's active row list and bump that
    // client's "completed" badge count (plus its thumbnail) in the same
    // update, so a client with remaining active designs stays visible with a
    // running completed tally instead of the design just silently disappearing.
    setClientGroups(prevGroups =>
      prevGroups
        .map(group =>
          group.client_id === clientId
            ? {
                ...group,
                designs: group.designs.filter(d => d.id !== designId),
                completed_count: group.completed_count + 1,
                completed_thumbnails: thumbnail
                  ? [{ id: designId, url: thumbnail }, ...group.completed_thumbnails]
                  : group.completed_thumbnails
              }
            : group
        )
        .filter(group => group.designs.length > 0)
    )
    setConfirmComplete(null)

    try {
      await completeDesign(designId)
    } catch (error: any) {
      console.error('Error completing design:', error)
      alert('Failed to complete design: ' + error.message)
    }
  }

  // Dismisses a completed design's thumbnail from the dashboard summary only
  // - the design itself is untouched and stays fully visible on the
  // Completed Orders page.
  const handleHideCompletedThumbnail = async (clientId: string, designId: string) => {
    setClientGroups(prevGroups =>
      prevGroups.map(group =>
        group.client_id === clientId
          ? {
              ...group,
              completed_count: Math.max(0, group.completed_count - 1),
              completed_thumbnails: group.completed_thumbnails.filter(t => t.id !== designId)
            }
          : group
      )
    )
    setCompletedTotal(prev => Math.max(0, prev - 1))

    try {
      await hideCompletedDesignFromDashboard(designId)
    } catch (error: any) {
      console.error('Error hiding completed design thumbnail:', error)
      alert('Failed to hide thumbnail: ' + error.message)
    }
  }

  const handleDeleteDesign = async () => {
    if (!confirmDelete) return
    
    try {
      console.log('Attempting to delete design:', confirmDelete.id)
      
      // Use the deleteDesign server action
      await deleteDesign(confirmDelete.id)

      console.log('Delete successful')

      removeDesignFromLocalState(confirmDelete.id)
      setConfirmDelete(null)
    } catch (error: any) {
      console.error('Error deleting design:', error)
      alert(`Failed to delete design: ${error.message || 'Unknown error'}\n\nCheck browser console for details.`)
    }
  }

  const calculateDaysSinceStart = (startDate: string | null | undefined): number => {
    if (!startDate) return 0
    const start = new Date(startDate)
    const now = new Date()
    const diffTime = now.getTime() - start.getTime()
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    return diffDays
  }

  const isOverdue = (design: DesignWithClient): boolean => {
    const daysSinceStart = calculateDaysSinceStart(design.start_date)
    return daysSinceStart > 10
  }

  // Dispatch-date urgency: yellow ~2 days out, red at 1 day out or overdue.
  // Signed days until the dispatch date (negative = overdue), anchored to
  // IST regardless of the viewer's own timezone - same convention as the
  // Timeline scheduler.
  const getDispatchDaysRemaining = (dispatchDate: string | null | undefined): number | null => {
    if (!dispatchDate) return null
    const todayIST = toISTDateOnly(new Date())
    const target = toISTDateOnly(new Date(dispatchDate))
    return Math.round((target.getTime() - todayIST.getTime()) / (1000 * 60 * 60 * 24))
  }

  const getDispatchUrgency = (dispatchDate: string | null | undefined): 'none' | 'normal' | 'warning' | 'critical' => {
    const days = getDispatchDaysRemaining(dispatchDate)
    if (days === null) return 'none'
    if (days <= 1) return 'critical'
    if (days <= 2) return 'warning'
    return 'normal'
  }

  const openAddDesignDialog = (clientId: string, clientName: string) => {
    setAddingForClient({ id: clientId, name: clientName })
    setNewDesignForm({
      title: "",
      type: "Sampling",
      quantity: 1,
      status: "Consultation",
      notes: "",
      price: "",
    })
    setImageFiles([])
    setImagePreviews([])
  }

  const closeAddDesignDialog = () => {
    setAddingForClient(null)
    setNewDesignForm({
      title: "",
      type: "Sampling",
      quantity: 1,
      status: "Consultation",
      notes: "",
      price: "",
    })
    setImageFiles([])
    setImagePreviews([])
  }

  const addNewDesignImageFiles = (files: File[]) => {
    if (files.length === 0) return
    setImageFiles(prev => [...prev, ...files])

    // Generate previews
    files.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreviews(prev => [...prev, reader.result as string])
      }
      reader.readAsDataURL(file)
    })
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    addNewDesignImageFiles(Array.from(e.target.files || []))
  }

  const removeImage = (index: number) => {
    setImageFiles(prev => prev.filter((_, i) => i !== index))
    setImagePreviews(prev => prev.filter((_, i) => i !== index))
  }

  const handleSaveNewDesign = async () => {
    if (!addingForClient || !newDesignForm.title) {
      alert("Please fill in all required fields")
      return
    }

    setSavingDesign(true)
    try {
      // Upload images first if any
      const imageUrls: string[] = []
      if (imageFiles.length > 0) {
        const uploadedUrls = await uploadImagesToCloudinary(imageFiles)
        imageUrls.push(...uploadedUrls)
      }

      // Calculate timeline using server action
      const timeline = await calculateTimeline(newDesignForm.quantity, newDesignForm.type)

      const addedDesign = await addDesign({
        client_id: addingForClient.id,
        title: newDesignForm.title,
        type: newDesignForm.type,
        quantity: newDesignForm.quantity,
        status: newDesignForm.status,
        notes: newDesignForm.notes,
        images: imageUrls,
        price: newDesignForm.price ? parseFloat(newDesignForm.price) : null
      })

      const shouldShowDesign =
        (activeFilter === 'All' || addedDesign.type === activeFilter) &&
        (!activeStageFilter || ['vacant', 'in-progress'].includes(addedDesign.stage_status?.[activeStageFilter] || 'vacant'))

      if (shouldShowDesign) {
        const newDesign: DesignWithClient = {
          ...addedDesign,
          client_name: addingForClient.name,
          client_id: addingForClient.id
        }

        setClientGroups(prevGroups => {
          const existingGroup = prevGroups.find(group => group.client_id === addingForClient.id)
          if (existingGroup) {
            return prevGroups.map(group =>
              group.client_id === addingForClient.id
                ? { ...group, designs: sortDesignsForDisplay([...group.designs, newDesign]), isExpanded: true }
                : group
            )
          }

          return [
            ...prevGroups,
            {
              client_id: addingForClient.id,
              client_name: addingForClient.name,
              merchandiser: null,
              designs: sortDesignsForDisplay([newDesign]),
              isExpanded: true,
              display_order: null,
              completed_count: 0,
              completed_thumbnails: []
            }
          ]
        })
      }

      closeAddDesignDialog()
    } catch (error: any) {
      console.error('Error saving design:', error)
      alert('Failed to save design: ' + error.message)
    } finally {
      setSavingDesign(false)
    }
  }

  const visibleClientGroups = useMemo(() => {
    let groups = clientGroups
    if (activeMerchandiserFilter) groups = groups.filter(g => g.merchandiser === activeMerchandiserFilter)
    if (activeTagFilter) groups = groups.filter(g => g.tag === activeTagFilter)
    return groups
  }, [clientGroups, activeMerchandiserFilter, activeTagFilter])

  const handleMerchandiserSaved = useCallback((clientId: string, merchandiser: string | null) => {
    setClientGroups(prevGroups =>
      prevGroups.map(group =>
        group.client_id === clientId ? { ...group, merchandiser } : group
      )
    )
  }, [])

  const handleTagSaved = useCallback((clientId: string, tag: string | null) => {
    setClientGroups(prevGroups =>
      prevGroups.map(group =>
        group.client_id === clientId ? { ...group, tag } : group
      )
    )
  }, [])

  const getTotalDesigns = () => {
    return visibleClientGroups.reduce((sum, group) => sum + group.designs.length, 0)
  }

  const toggleStageFilter = (stage: DesignStatus) => {
    if (activeStageFilter === stage) {
      setActiveStageFilter(null) // Clear filter if clicking same stage
    } else {
      setActiveStageFilter(stage) // Set new stage filter
    }
  }

  const normalizeClientOrder = async () => {
    if (reindexingClients) return
    if (!confirm('Reindex client order based on the current visible order? This will overwrite existing priorities.')) {
      return
    }

    const orderedGroups = [...clientGroups]
    const updatedGroups = await applyClientReindex(orderedGroups, false)
    if (updatedGroups) {
      setClientGroups(updatedGroups)
    }
  }

  // Drag and Drop Handlers for Clients
  const handleClientDragStart = (clientId: string) => {
    setDraggedClientId(clientId)
  }

  const handleClientDragOver = (e: React.DragEvent, clientId: string) => {
    e.preventDefault()
    setDragOverClientId(clientId)
  }

  const handleClientDrop = async (e: React.DragEvent, targetClientId: string) => {
    e.preventDefault()
    await performClientReorder(targetClientId)
  }

  const performClientReorder = async (targetClientId: string) => {
    if (!draggedClientId || draggedClientId === targetClientId) {
      setDraggedClientId(null)
      setDragOverClientId(null)
      return
    }

    // Reorder client groups in UI immediately
    const reorderedGroups = [...clientGroups]
    const draggedIndex = reorderedGroups.findIndex(g => g.client_id === draggedClientId)
    const targetIndex = reorderedGroups.findIndex(g => g.client_id === targetClientId)
    
    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedClientId(null)
      setDragOverClientId(null)
      return
    }
    
    const [draggedItem] = reorderedGroups.splice(draggedIndex, 1)
    reorderedGroups.splice(targetIndex, 0, draggedItem)

    const draggedNewIndex = reorderedGroups.findIndex(g => g.client_id === draggedItem.client_id)
    const above = draggedNewIndex > 0 ? reorderedGroups[draggedNewIndex - 1]?.display_order ?? null : null
    const below = draggedNewIndex < reorderedGroups.length - 1
      ? reorderedGroups[draggedNewIndex + 1]?.display_order ?? null
      : null
    const newPriority = computeMidpointPriority(above, below)
    draggedItem.display_order = newPriority
    
    // Update UI immediately
    setClientGroups(reorderedGroups)

    // Save to database in background (don't block UI)
    const orderInfo = reorderedGroups.map((g, i) => ({ name: g.client_name, order: i }))
    console.log('=== SAVING CLIENT ORDER ===', orderInfo)
    try {
      await updateClientOrder(draggedItem.client_id, newPriority)
    } catch (error) {
      console.error('❌ Error saving client order:', error)
      alert('Failed to save client order. Please refresh and try again.')
    }

    setDraggedClientId(null)
    setDragOverClientId(null)
  }

  const handleClientDragEnd = () => {
    setDraggedClientId(null)
    setDragOverClientId(null)
  }

  // Open tracking page handler
  const handleOpenTracking = async (clientId: string) => {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || window.location.origin
      const response = await fetch(`/api/client-token?clientId=${clientId}`)
      const data = await response.json()
      
      if (data.trackingToken) {
        const trackingUrl = `${baseUrl}/track/${data.trackingToken}`
        window.open(trackingUrl, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      console.error('Error opening tracking link:', err)
    }
  }

  // Drag and Drop Handlers for Designs within a Client
  const handleDesignDragStart = (designId: string) => {
    setDraggedDesignId(designId)
  }

  const handleDesignDragOver = (e: React.DragEvent, designId: string) => {
    e.preventDefault()
    setDragOverDesignId(designId)
  }

  const handleDesignDrop = async (e: React.DragEvent, targetDesignId: string, clientId: string) => {
    e.preventDefault()
    e.stopPropagation()
    await performDesignReorder(targetDesignId)
  }

  const performDesignReorder = async (targetDesignId: string) => {
    if (!draggedDesignId || draggedDesignId === targetDesignId) {
      setDraggedDesignId(null)
      setDragOverDesignId(null)
      return
    }

    // Get all designs in a flat list (maintaining global order)
    const allDesigns: DesignWithClient[] = []
    clientGroups.forEach(group => {
      allDesigns.push(...group.designs)
    })

    // Find indices in global list
    const draggedIndex = allDesigns.findIndex(d => d.id === draggedDesignId)
    const targetIndex = allDesigns.findIndex(d => d.id === targetDesignId)
    
    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedDesignId(null)
      setDragOverDesignId(null)
      return
    }

    const targetDesign = allDesigns[targetIndex]
    const draggedDesign = allDesigns[draggedIndex]

    // Reorder in global list
    const [draggedItem] = allDesigns.splice(draggedIndex, 1)
    allDesigns.splice(targetIndex, 0, draggedItem)

    // If user drops onto a priority item, make dragged item priority (and vice versa)
    const shouldBePriority = targetDesign?.is_priority ?? false
    const wasPriority = draggedDesign?.is_priority ?? false
    const priorityChanged = shouldBePriority !== wasPriority
    if (priorityChanged) {
      draggedItem.is_priority = shouldBePriority
    }

    // Update display_order in the design objects themselves
    allDesigns.forEach((design, index) => {
      design.display_order = index
    })

    // Update UI immediately - reorganize designs into client groups
    const updatedGroupedByClient: Record<string, DesignWithClient[]> = {}
    allDesigns.forEach(design => {
      const cid = design.client_id || 'unknown'
      if (!updatedGroupedByClient[cid]) {
        updatedGroupedByClient[cid] = []
      }
      updatedGroupedByClient[cid].push(design)
    })

    const updatedGroups = clientGroups.map(group => ({
      ...group,
      designs: updatedGroupedByClient[group.client_id] || []
    }))
    
    setClientGroups(updatedGroups)

    // Save to database in background (don't block UI)
    const orderInfo = allDesigns.map((d, i) => ({ title: d.title, order: i }))
    console.log('=== SAVING DESIGN ORDER ===', orderInfo)
    try {
      // Update all design orders using server action
      await Promise.all(
        allDesigns.map((design, index) =>
          updateDesignOrder(design.id, index)
        )
      )

      if (priorityChanged) {
        await updateDesignPriority(draggedItem.id, shouldBePriority)
      }
    } catch (error) {
      console.error('❌ Error saving design order:', error)
      alert('Failed to save design order. Please refresh and try again.')
      fetchDesigns()
    }

    setDraggedDesignId(null)
    setDragOverDesignId(null)
  }

  const handleDesignDragEnd = () => {
    setDraggedDesignId(null)
    setDragOverDesignId(null)
  }

  // Native HTML5 drag-and-drop (draggable/onDragStart/onDragOver/onDrop) only
  // fires for mouse input - touch never triggers it. This factory drives the
  // same reorder state/logic from touch events on a dedicated grip handle
  // instead, so mobile users can reorder too. The handle carries
  // touchAction: 'none' so the browser never treats the gesture as a page
  // scroll, which means preventDefault() in onTouchMove is not fighting a
  // passive listener.
  function createTouchDragHandlers(options: {
    onStart: (id: string) => void
    onOver: (id: string) => void
    onDrop: (id: string) => void
    onEnd: () => void
  }) {
    const getRowId = (el: Element | null): string | null =>
      el?.closest<HTMLElement>('[data-drag-id]')?.dataset.dragId ?? null

    const onTouchStart = (e: React.TouchEvent, id: string) => {
      options.onStart(id)
    }

    const onTouchMove = (e: React.TouchEvent) => {
      e.preventDefault()
      const touch = e.touches[0]
      const id = getRowId(document.elementFromPoint(touch.clientX, touch.clientY))
      if (id) options.onOver(id)
    }

    const onTouchEnd = (e: React.TouchEvent) => {
      const touch = e.changedTouches[0]
      const id = touch ? getRowId(document.elementFromPoint(touch.clientX, touch.clientY)) : null
      if (id) options.onDrop(id)
      options.onEnd()
    }

    const onTouchCancel = () => {
      options.onEnd()
    }

    return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel }
  }

  const clientTouchDragHandlers = createTouchDragHandlers({
    onStart: handleClientDragStart,
    onOver: setDragOverClientId,
    onDrop: performClientReorder,
    onEnd: handleClientDragEnd,
  })

  const designTouchDragHandlers = createTouchDragHandlers({
    onStart: handleDesignDragStart,
    onOver: setDragOverDesignId,
    onDrop: performDesignReorder,
    onEnd: handleDesignDragEnd,
  })

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Filter Toggle Skeleton */}
        <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-lg shadow animate-pulse">
          <div className="flex items-center gap-4">
            <div className="h-4 w-24 bg-gray-200 rounded"></div>
            <div className="flex gap-2">
              <div className="h-8 w-24 bg-gray-200 rounded"></div>
              <div className="h-8 w-28 bg-gray-200 rounded"></div>
              <div className="h-8 w-32 bg-gray-200 rounded"></div>
            </div>
          </div>
          <div className="h-4 w-32 bg-gray-200 rounded"></div>
        </div>

        {/* Table Skeleton */}
        <div className="bg-white rounded-lg shadow">
          <div className="animate-pulse">
            {/* Header */}
            <div className="bg-gray-50 p-4 border-b">
              <div className="flex gap-4">
                <div className="h-4 w-48 bg-gray-200 rounded"></div>
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="h-4 w-20 bg-gray-200 rounded"></div>
                ))}
              </div>
            </div>
            {/* Rows */}
            {[...Array(5)].map((_, i) => (
              <div key={i} className="p-4 border-b">
                <div className="flex gap-4 items-center">
                  <div className="h-12 w-12 bg-gray-200 rounded"></div>
                  <div className="flex-1">
                    <div className="h-4 w-48 bg-gray-200 rounded mb-2"></div>
                    <div className="h-3 w-32 bg-gray-200 rounded"></div>
                  </div>
                  {[...Array(8)].map((_, j) => (
                    <div key={j} className="h-8 w-20 bg-gray-200 rounded"></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="text-center text-gray-500 text-sm mt-4">
          Loading designs from database...
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-lg shadow space-y-3">
        {/* Merchandiser Filter */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-gray-700">Filter by Merchandiser:</span>
          <div className="flex gap-2 flex-wrap items-center">
            <Button
              variant={activeMerchandiserFilter === null ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveMerchandiserFilter(null)}
            >
              All
            </Button>
            {merchandiserNames.map(name => (
              <button
                key={name}
                onClick={() => setActiveMerchandiserFilter(activeMerchandiserFilter === name ? null : name)}
                className={activeMerchandiserFilter === name ? "ring-2 ring-offset-1 ring-gray-400 rounded-full" : ""}
              >
                <MerchandiserTag name={name} />
              </button>
            ))}
          </div>
        </div>

        {/* Tag Filter */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-gray-700">Filter by Tag:</span>
          <div className="flex gap-2 flex-wrap items-center">
            <Button
              variant={activeTagFilter === null ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTagFilter(null)}
            >
              All
            </Button>
            {CLIENT_TAGS.map(t => {
              const color = getClientTagColor(t)
              return (
                <button
                  key={t}
                  onClick={() => setActiveTagFilter(activeTagFilter === t ? null : t)}
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${color.bg} ${color.text} ${color.border} hover:opacity-80 transition-opacity ${
                    activeTagFilter === t ? "ring-2 ring-offset-1 ring-gray-400" : ""
                  }`}
                >
                  {t}
                </button>
              )
            })}
          </div>
        </div>

        {/* Type Filter */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="text-sm font-medium text-gray-700">Filter by Type:</span>
            <div className="flex gap-2">
            <Button
              variant={activeFilter === 'All' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveFilter('All')}
            >
              All Designs
            </Button>
            <Button
              variant={activeFilter === 'Sampling' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveFilter('Sampling')}
            >
              Sampling Only
            </Button>
            <Button
              variant={activeFilter === 'Production' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveFilter('Production')}
            >
              Production Only
            </Button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700">Added in:</span>
              <select
                value={activeMonthFilter ?? 'All'}
                onChange={(e) => setActiveMonthFilter(e.target.value === 'All' ? null : e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="All">All time</option>
                {monthOptions.map(key => (
                  <option key={key} value={key}>{formatMonthLabel(key)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={collapseAllClients}
              disabled={visibleClientGroups.length === 0}
              title="Collapse all client sections"
            >
              Collapse All
            </Button>
            {activeStageFilter && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-md border border-blue-200">
                <span className="text-sm text-blue-700">
                  Stage: <strong>{activeStageFilter}</strong> (incomplete)
                </span>
                <button
                  onClick={() => setActiveStageFilter(null)}
                  className="text-blue-500 hover:text-blue-700 transition-colors"
                  title="Clear stage filter"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className="text-sm text-gray-600">
              Active: <span className="font-semibold">{getTotalDesigns()}</span> designs
            </div>
            <div className="text-sm text-green-700">
              Completed: <span className="font-semibold">{completedTotal}</span> designs
            </div>
            <div className="text-sm text-gray-600">
              Total: <span className="font-semibold">{visibleClientGroups.length}</span> clients
            </div>
          </div>
        </div>
      </div>

      {/* CRM-Style Table */}
      <div className="bg-white rounded-lg shadow">
        <table ref={tableRef} className="min-w-full divide-y divide-gray-200">
          {/* Sticky is set on each <th> (STICKY_TH), not the <thead>: iPad
              Safari/WebKit doesn't pin a sticky <thead>. -top-8 cancels the
              p-8 on the page's scrolling <main> so it pins flush to the top.
              useStickyHeaderFallback covers browsers where even that fails. */}
          <thead className="bg-gray-50">
            <tr>
              <th className={`${STICKY_TH} px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-64 bg-gray-50`}>
                Client / Product
              </th>
                {STAGES.map(stage => (
                  <th 
                    key={stage} 
                    className={`${STICKY_TH} px-4 py-3 text-center text-xs font-medium uppercase tracking-wider cursor-pointer transition-colors ${
                      activeStageFilter === stage 
                        ? 'bg-blue-100 text-blue-700 font-bold' 
                        : 'text-gray-500 hover:bg-gray-100 bg-gray-50'
                    }`}
                    onClick={() => toggleStageFilter(stage)}
                    title={`Click to filter designs with incomplete ${stage}`}
                  >
                    {stage}
                  </th>
                ))}
                <th className={`${STICKY_TH} px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-32 bg-gray-50`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {visibleClientGroups.length === 0 ? (
                <tr>
                  <td colSpan={STAGES.length + 2} className="px-6 py-12 text-center text-gray-500">
                    {clientGroups.length === 0
                      ? activeMonthFilter
                        ? `No orders added in ${formatMonthLabel(activeMonthFilter)}.`
                        : "No designs found. Add a client and create your first design order!"
                      : activeTagFilter && activeMerchandiserFilter
                      ? `No clients tagged "${activeTagFilter}" for merchandiser "${activeMerchandiserFilter}".`
                      : activeTagFilter
                      ? `No clients tagged "${activeTagFilter}".`
                      : `No clients tagged to "${activeMerchandiserFilter}".`}
                  </td>
                </tr>
              ) : (
                visibleClientGroups.map(group => (
                  <ClientGroupRow
                    key={group.client_id}
                    group={group}
                    onToggle={() => toggleClientExpansion(group.client_id)}
                    onUpdateStatus={updateDesignStatusLocal}
                    onUpdateStageStatus={updateStageStatus}
                    onRequestStitchingComplete={requestStitchingComplete}
                    onRequestConsultationComplete={requestConsultationComplete}
                    onTogglePriority={togglePriority}
                    onImageClick={setPreviewImage}
                    onTileClick={openNotesModal}
                    onCompleteClick={setConfirmComplete}
                    onDeleteClick={setConfirmDelete}
                    onAddDesign={openAddDesignDialog}
                    onHoldClient={handleHoldClient}
                    onEditMerchandiser={(id, name, merchandiser) => setEditingMerchandiserFor({ id, name, merchandiser })}
                    onTagSaved={handleTagSaved}
                    isOverdue={isOverdue}
                    getDispatchUrgency={getDispatchUrgency}
                    getDispatchDaysRemaining={getDispatchDaysRemaining}
                    onClientDragStart={handleClientDragStart}
                    onClientDragOver={handleClientDragOver}
                    onClientDrop={handleClientDrop}
                    onClientDragEnd={handleClientDragEnd}
                    onDesignDragStart={handleDesignDragStart}
                    onDesignDragOver={handleDesignDragOver}
                    onDesignDrop={handleDesignDrop}
                    onDesignDragEnd={handleDesignDragEnd}
                    draggedClientId={draggedClientId}
                    dragOverClientId={dragOverClientId}
                    draggedDesignId={draggedDesignId}
                    dragOverDesignId={dragOverDesignId}
                    onCopyTrackingLink={handleOpenTracking}
                    onHideCompletedThumbnail={handleHideCompletedThumbnail}
                    clientTouchDragHandlers={clientTouchDragHandlers}
                    designTouchDragHandlers={designTouchDragHandlers}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

      {/* Image Preview Modal */}
      <ImagePreviewDialog imageUrl={previewImage} onClose={() => setPreviewImage(null)} />

      {/* Merchandiser Tag Modal */}
      {editingMerchandiserFor && (
        <EditMerchandiserDialog
          clientId={editingMerchandiserFor.id}
          clientName={editingMerchandiserFor.name}
          currentMerchandiser={editingMerchandiserFor.merchandiser}
          open={!!editingMerchandiserFor}
          onOpenChange={(open) => {
            if (!open) setEditingMerchandiserFor(null)
          }}
          onSaved={(merchandiser) => {
            handleMerchandiserSaved(editingMerchandiserFor.id, merchandiser)
          }}
        />
      )}

      {/* Notes Modal */}
      <Dialog open={!!editingDesign} onOpenChange={closeNotesModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              Edit Design
            </DialogTitle>
            <DialogDescription>
              Update the details, notes and images for this design.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title-editor">Design Title *</Label>
              <Input
                id="title-editor"
                placeholder="e.g., Summer Collection Dress"
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="type-editor">Type</Label>
                <Select
                  value={typeValue}
                  onValueChange={(value: DesignType) => {
                    setTypeValue(value)
                    if (value === 'Sampling') setQuantityValue(1)
                  }}
                >
                  <SelectTrigger id="type-editor">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sampling">Sampling</SelectItem>
                    <SelectItem value="Production">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {typeValue === 'Production' && (
                <div className="grid gap-2">
                  <Label htmlFor="quantity-editor">Quantity</Label>
                  <Input
                    id="quantity-editor"
                    type="number"
                    min="1"
                    value={quantityValue}
                    onChange={(e) => setQuantityValue(parseInt(e.target.value) || 1)}
                  />
                </div>
              )}
            </div>

            {typeValue === 'Production' && (
              <div className="grid gap-2">
                <Label htmlFor="completed-qty-editor">Pieces Completed</Label>
                <Input
                  id="completed-qty-editor"
                  type="number"
                  min="0"
                  max={quantityValue}
                  value={completedQtyValue}
                  onChange={(e) => setCompletedQtyValue(Math.max(0, Math.min(parseInt(e.target.value) || 0, quantityValue)))}
                />
                <p className="text-xs text-gray-400">Out of {quantityValue} total pieces for this design.</p>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="price-editor">Amount</Label>
              <Input
                id="price-editor"
                type="number"
                min="0"
                step="0.01"
                placeholder="To be filled later if not known yet"
                value={priceValue}
                onChange={(e) => setPriceValue(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="dispatch-date-editor">Dispatch Date</Label>
              <Input
                id="dispatch-date-editor"
                type="date"
                value={dispatchDateValue}
                onChange={(e) => setDispatchDateValue(e.target.value)}
              />
              <p className="text-xs text-gray-400">
                The date this order should ship from our end. Tiles turn yellow ~2 days out, red at 1 day out or overdue.
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notes-editor">Notes</Label>
              <textarea
                id="notes-editor"
                className="flex min-h-[150px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Type your notes here..."
                value={notesValue}
                onChange={(e) => setNotesValue(e.target.value)}
              />
            </div>

            {/* Image Upload Section */}
            <div className="grid gap-2">
              <Label>Design Images</Label>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-md transition-colors">
                    <Plus className="h-4 w-4 text-blue-600" />
                    <span className="text-sm text-blue-600">Upload Images</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleEditImageSelect}
                  />
                </label>
                {editImageFiles.length > 0 && (
                  <span className="text-sm text-gray-600">{editImageFiles.length} new image{editImageFiles.length !== 1 ? 's' : ''} selected</span>
                )}
              </div>
              <p className="text-xs text-gray-400 flex items-center gap-1.5">
                <ClipboardPaste className="h-3.5 w-3.5" />
                Tip: copy an image and press Ctrl+V (Cmd+V on Mac) to add it instantly.
              </p>

              {/* Current Images */}
              {editingDesign && editingDesign.images && editingDesign.images.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs text-gray-500 font-medium">Current Images ({editingDesign.images.length})</div>
                  <div className="grid grid-cols-4 gap-2">
                    {editingDesign.images.map((imageUrl, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={imageUrl}
                          alt={`Current ${index + 1}`}
                          className="w-full h-20 object-cover rounded border cursor-pointer"
                          onClick={() => setPreviewImage(imageUrl)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* New Image Previews */}
              {editImagePreviews.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs text-gray-500 font-medium">New Images to Upload</div>
                  <div className="grid grid-cols-4 gap-2">
                    {editImagePreviews.map((preview, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={preview}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-20 object-cover rounded border"
                        />
                        <button
                          onClick={() => removeEditImage(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {editingDesign && (
              <div className="text-xs text-gray-500 space-y-1">
                <div><strong>Client:</strong> {editingDesign.client_name}</div>
                <div><strong>Current Stage:</strong> {editingDesign.status}</div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeNotesModal}
            >
              Cancel
            </Button>
            <Button onClick={saveNotes} disabled={savingNotes}>
              {savingNotes ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Confirmation Modal */}
      <Dialog open={!!confirmComplete} onOpenChange={() => setConfirmComplete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              Mark as Completed
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to mark this design as completed? All stages will be marked as completed and the status will be set to Dispatch.
            </DialogDescription>
          </DialogHeader>
          {confirmComplete && (
            <div className="py-4 space-y-2 text-sm">
              <div><strong>Design:</strong> {confirmComplete.title}</div>
              <div><strong>Client:</strong> {confirmComplete.client_name}</div>
              <div><strong>Type:</strong> {confirmComplete.type}</div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmComplete(null)}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCompleteDesign}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Mark as Completed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!confirmDelete} onOpenChange={() => setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-600" />
              Remove Design
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this design? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {confirmDelete && (
            <div className="py-4 space-y-2 text-sm">
              <div><strong>Design:</strong> {confirmDelete.title}</div>
              <div><strong>Client:</strong> {confirmDelete.client_name}</div>
              <div><strong>Type:</strong> {confirmDelete.type}</div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDelete(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteDesign}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Remove Design
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stitching Complete - Karigaar Selection */}
      <Dialog open={!!stitchingPrompt} onOpenChange={(open) => !open && setStitchingPrompt(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Who stitched this piece?</DialogTitle>
            <DialogDescription>
              Select the karigaar who completed stitching. This credits the piece to their performance record.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Select value={selectedKarigaar} onValueChange={setSelectedKarigaar}>
              <SelectTrigger>
                <SelectValue placeholder="Choose karigaar" />
              </SelectTrigger>
              <SelectContent>
                {KARIGAAR_NAMES.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setStitchingPrompt(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmStitchingComplete}
              disabled={!selectedKarigaar}
            >
              Mark Complete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!consultationPrompt} onOpenChange={(open) => !open && setConsultationPrompt(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Finish Consultation</DialogTitle>
            <DialogDescription>
              Merchandiser, delivery date, and the four production requirements are required before production can begin.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="consultation-merchandiser">Merchandiser</Label>
              <Select value={consultationMerchandiser} onValueChange={setConsultationMerchandiser}>
                <SelectTrigger id="consultation-merchandiser">
                  <SelectValue placeholder="Assign a merchandiser" />
                </SelectTrigger>
                <SelectContent>
                  {merchandiserNames.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="consultation-delivery-date">Delivery Date</Label>
              <Input
                id="consultation-delivery-date"
                type="date"
                value={consultationDeliveryDate}
                onChange={(e) => setConsultationDeliveryDate(e.target.value)}
              />
            </div>

            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-semibold text-slate-700">Production requirements</div>
              {[
                { key: 'pattern', label: 'Is pattern required?' },
                { key: 'dye', label: 'Is dye required?' },
                { key: 'print', label: 'Is print required?' },
                { key: 'embroidery', label: 'Is embroidery required?' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
                  <span className="text-sm text-slate-700">{item.label}</span>
                  <div className="flex items-center gap-2">
                    {(['yes', 'no'] as const).map((option) => (
                      <label key={option} className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                        <input
                          type="radio"
                          name={item.key}
                          checked={consultationRequirements[item.key as keyof typeof consultationRequirements] === option}
                          onChange={() => setConsultationRequirements((prev) => ({ ...prev, [item.key]: option }))}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConsultationPrompt(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmConsultationComplete}
              disabled={!consultationMerchandiser || !consultationDeliveryDate || Object.values(consultationRequirements).some((value) => value === null)}
            >
              Mark Complete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Design Dialog */}
      <Dialog open={!!addingForClient} onOpenChange={() => closeAddDesignDialog()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-blue-600" />
              Add New Design for {addingForClient?.name}
            </DialogTitle>
            <DialogDescription>
              Create a new design order for this client.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {/* Title */}
            <div className="grid gap-2">
              <Label htmlFor="design-title">Design Title *</Label>
              <Input
                id="design-title"
                value={newDesignForm.title}
                onChange={(e) => setNewDesignForm({ ...newDesignForm, title: e.target.value })}
                placeholder="Enter design name"
              />
            </div>

            {/* Amount */}
            <div className="grid gap-2">
              <Label htmlFor="design-price">Amount</Label>
              <Input
                id="design-price"
                type="number"
                min="0"
                step="0.01"
                value={newDesignForm.price}
                onChange={(e) => setNewDesignForm({ ...newDesignForm, price: e.target.value })}
                placeholder="To be filled later if not known yet"
              />
            </div>

            {/* Type */}
            <div className="grid gap-2">
              <Label htmlFor="design-type">Type *</Label>
              <Select
                value={newDesignForm.type}
                onValueChange={(value: DesignType) => setNewDesignForm({ ...newDesignForm, type: value })}
              >
                <SelectTrigger id="design-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sampling">Sampling</SelectItem>
                  <SelectItem value="Production">Production</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Quantity (only for Production) */}
            {newDesignForm.type === 'Production' && (
              <div className="grid gap-2">
                <Label htmlFor="design-quantity">Quantity</Label>
                <Input
                  id="design-quantity"
                  type="number"
                  min="1"
                  value={newDesignForm.quantity}
                  onChange={(e) => setNewDesignForm({ ...newDesignForm, quantity: parseInt(e.target.value) || 1 })}
                />
              </div>
            )}

            {/* Initial Status */}
            <div className="grid gap-2">
              <Label htmlFor="design-status">Initial Status</Label>
              <Select
                value={newDesignForm.status}
                onValueChange={(value: DesignStatus) => setNewDesignForm({ ...newDesignForm, status: value })}
              >
                <SelectTrigger id="design-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAGES.map(stage => (
                    <SelectItem key={stage} value={stage}>{stage}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div className="grid gap-2">
              <Label htmlFor="design-notes">Notes</Label>
              <textarea
                id="design-notes"
                value={newDesignForm.notes}
                onChange={(e) => setNewDesignForm({ ...newDesignForm, notes: e.target.value })}
                className="min-h-[100px] w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add status updates, sizes, measurements, client instructions, or any custom information..."
              />
            </div>

            {/* Image Upload */}
            <div className="grid gap-2">
              <Label>Design Images</Label>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-md transition-colors">
                    <Upload className="h-4 w-4 text-blue-600" />
                    <span className="text-sm text-blue-600">Upload Images</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleImageSelect}
                  />
                </label>
                {imageFiles.length > 0 && (
                  <span className="text-sm text-gray-600">{imageFiles.length} image{imageFiles.length !== 1 ? 's' : ''} selected</span>
                )}
              </div>
              <p className="text-xs text-gray-400 flex items-center gap-1.5">
                <ClipboardPaste className="h-3.5 w-3.5" />
                Tip: copy an image and press Ctrl+V (Cmd+V on Mac) to add it instantly.
              </p>

              {/* Image Previews */}
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {imagePreviews.map((preview, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={preview}
                        alt={`Preview ${index + 1}`}
                        className="w-full h-24 object-cover rounded border"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeAddDesignDialog}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSaveNewDesign}
              disabled={savingDesign || !newDesignForm.title}
            >
              {savingDesign ? "Saving..." : "Add Design"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface TouchDragHandlers {
  onTouchStart: (e: React.TouchEvent, id: string) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: (e: React.TouchEvent) => void
  onTouchCancel: () => void
}

interface ClientGroupRowProps {
  group: ClientGroup
  onToggle: () => void
  onUpdateStatus: (designId: string, status: DesignStatus) => void
  onUpdateStageStatus: (designId: string, stage: DesignStatus, state: StageState) => void
  onRequestStitchingComplete: (design: DesignWithClient, stage: DesignStatus) => void
  onRequestConsultationComplete: (design: DesignWithClient, stage: DesignStatus) => void
  onTogglePriority: (designId: string, currentPriority: boolean) => void
  onImageClick: (imageUrl: string) => void
  onTileClick: (design: DesignWithClient) => void
  onCompleteClick: (design: DesignWithClient) => void
  onDeleteClick: (design: DesignWithClient) => void
  onAddDesign: (clientId: string, clientName: string) => void
  onHoldClient: (clientId: string, clientName: string) => void
  onEditMerchandiser: (clientId: string, clientName: string, merchandiser: string | null) => void
  onTagSaved: (clientId: string, tag: string | null) => void
  isOverdue: (design: DesignWithClient) => boolean
  getDispatchUrgency: (dispatchDate: string | null | undefined) => 'none' | 'normal' | 'warning' | 'critical'
  getDispatchDaysRemaining: (dispatchDate: string | null | undefined) => number | null
  onClientDragStart: (clientId: string) => void
  onClientDragOver: (e: React.DragEvent, clientId: string) => void
  onClientDrop: (e: React.DragEvent, clientId: string) => void
  onClientDragEnd: () => void
  onDesignDragStart: (designId: string) => void
  onDesignDragOver: (e: React.DragEvent, designId: string) => void
  onDesignDrop: (e: React.DragEvent, designId: string, clientId: string) => void
  onDesignDragEnd: () => void
  draggedClientId: string | null
  dragOverClientId: string | null
  draggedDesignId: string | null
  dragOverDesignId: string | null
  onCopyTrackingLink: (clientId: string) => void
  clientTouchDragHandlers: TouchDragHandlers
  designTouchDragHandlers: TouchDragHandlers
  onHideCompletedThumbnail: (clientId: string, designId: string) => void
}

function ClientGroupRow({
  group,
  onToggle,
  onUpdateStatus,
  onUpdateStageStatus,
  onRequestStitchingComplete,
  onRequestConsultationComplete,
  onTogglePriority,
  onImageClick,
  onTileClick,
  onCompleteClick,
  onDeleteClick,
  onAddDesign,
  onHoldClient,
  onEditMerchandiser,
  onTagSaved,
  onHideCompletedThumbnail,
  isOverdue,
  getDispatchUrgency,
  getDispatchDaysRemaining,
  onClientDragStart,
  onClientDragOver,
  onClientDrop,
  onClientDragEnd,
  onDesignDragStart,
  onDesignDragOver,
  onDesignDrop,
  onDesignDragEnd,
  draggedClientId,
  dragOverClientId,
  draggedDesignId,
  dragOverDesignId,
  onCopyTrackingLink,
  clientTouchDragHandlers,
  designTouchDragHandlers
}: ClientGroupRowProps) {
  const isDraggingClient = draggedClientId === group.client_id
  const isOverClient = dragOverClientId === group.client_id

  // Soonest dispatch deadline among this client's designs - the tile and
  // the countdown badge both reflect whichever order needs attention first.
  const dispatchDaysList = group.designs
    .map(d => getDispatchDaysRemaining(d.dispatch_date))
    .filter((d): d is number => d !== null)
  const soonestDispatchDays = dispatchDaysList.length > 0 ? Math.min(...dispatchDaysList) : null
  const clientDispatchUrgency: 'none' | 'normal' | 'warning' | 'critical' =
    soonestDispatchDays === null ? 'none' : soonestDispatchDays <= 1 ? 'critical' : soonestDispatchDays <= 2 ? 'warning' : 'normal'
  const clientDispatchClass =
    clientDispatchUrgency === 'critical'
      ? 'bg-red-100 hover:bg-red-200'
      : clientDispatchUrgency === 'warning'
      ? 'bg-yellow-100 hover:bg-yellow-200'
      : 'bg-gray-100 hover:bg-gray-200'

  const dispatchCountdownLabel = (days: number): string => {
    if (days < 0) return `Overdue ${Math.abs(days)}d`
    if (days === 0) return 'Due today'
    return `${days}d left`
  }

  return (
    <>
      {/* Client Header Row */}
      <tr
        data-drag-id={group.client_id}
        className={`${clientDispatchClass} cursor-move transition-all ${
          isDraggingClient ? 'opacity-50' : ''
        } ${isOverClient ? 'border-t-4 border-t-blue-500' : ''}`}
        draggable
        onDragStart={() => onClientDragStart(group.client_id)}
        onDragOver={(e) => onClientDragOver(e, group.client_id)}
        onDrop={(e) => onClientDrop(e, group.client_id)}
        onDragEnd={onClientDragEnd}
      >
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="flex items-center gap-2">
            <span
              className="cursor-grab text-gray-400 touch-none"
              style={{ touchAction: 'none' }}
              title="Drag to reorder"
              onTouchStart={(e) => clientTouchDragHandlers.onTouchStart(e, group.client_id)}
              onTouchMove={clientTouchDragHandlers.onTouchMove}
              onTouchEnd={clientTouchDragHandlers.onTouchEnd}
              onTouchCancel={clientTouchDragHandlers.onTouchCancel}
            >
              <GripVertical className="h-4 w-4" />
            </span>
            <span
              className="cursor-pointer"
              onClick={onToggle}
            >
              {group.isExpanded ? (
                <ChevronDown className="h-5 w-5 text-gray-500" />
              ) : (
                <ChevronRight className="h-5 w-5 text-gray-500" />
              )}
            </span>
            <div className="flex-1" onClick={onToggle}>
              <div className="flex items-center gap-2">
                <div className="text-sm font-bold text-gray-900">{group.client_name}</div>
                {soonestDispatchDays !== null && (
                  <span
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                      clientDispatchUrgency === 'critical'
                        ? 'bg-red-200 text-red-800'
                        : clientDispatchUrgency === 'warning'
                        ? 'bg-yellow-200 text-yellow-800'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                    title="Time remaining until the soonest dispatch date set for this client"
                  >
                    <Clock className="h-3 w-3" />
                    {dispatchCountdownLabel(soonestDispatchDays)}
                  </span>
                )}
                {group.merchandiser ? (
                  <MerchandiserTag
                    name={group.merchandiser}
                    onClick={(e) => {
                      e.stopPropagation()
                      onEditMerchandiser(group.client_id, group.client_name, group.merchandiser)
                    }}
                  />
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onEditMerchandiser(group.client_id, group.client_name, null)
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-gray-400 border border-dashed border-gray-300 hover:border-gray-400 hover:text-gray-600 transition-colors"
                    title="Tag a merchandiser"
                  >
                    <Tag className="w-3 h-3" />
                    Tag
                  </button>
                )}
                <div onClick={(e) => e.stopPropagation()}>
                  <ClientTagBadge
                    clientId={group.client_id}
                    tag={group.tag ?? null}
                    onTagChanged={(tag) => onTagSaved(group.client_id, tag)}
                  />
                </div>
                {group.completed_count > 0 && (
                  <span
                    className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"
                    title={`${group.completed_count} design${group.completed_count !== 1 ? 's' : ''} completed for this client`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {group.completed_count} completed
                  </span>
                )}
              </div>
              {group.completed_thumbnails.length > 0 && (
                <div className="flex items-center gap-1 mt-1 w-px min-w-full overflow-x-auto">
                  {group.completed_thumbnails.map((thumb) => (
                    <div
                      key={thumb.id}
                      className="group/thumb relative w-6 h-6 flex-shrink-0 rounded overflow-hidden border border-green-200 cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation()
                        onImageClick(thumb.url)
                      }}
                    >
                      <Image
                        src={thumb.url}
                        alt="Completed design"
                        fill
                        className="object-cover"
                        sizes="24px"
                        unoptimized
                      />
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onHideCompletedThumbnail(group.client_id, thumb.id)
                        }}
                        className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover/thumb:opacity-100 transition-opacity"
                        title="Already shipped separately - remove from here (stays in Completed Orders)"
                      >
                        <X className="h-3.5 w-3.5 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="text-xs text-gray-500">{group.designs.length} product{group.designs.length !== 1 ? 's' : ''}</div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 hover:bg-blue-100"
              onClick={(e) => {
                e.stopPropagation()
                onAddDesign(group.client_id, group.client_name)
              }}
              title="Add new design for this client"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </td>
        {STAGES.map(stage => (
          <td key={stage} className="px-4 py-4"></td>
        ))}
        <td className="px-4 py-4">
          <div className="flex items-center justify-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 transition-colors hover:bg-purple-100"
              onClick={(e) => {
                e.stopPropagation()
                onCopyTrackingLink(group.client_id)
              }}
              title="View tracking page"
            >
              <Link2 className="h-4 w-4 text-purple-600" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 hover:bg-orange-100"
              onClick={(e) => {
                e.stopPropagation()
                onHoldClient(group.client_id, group.client_name)
              }}
              title="Mark client as unresponsive and move to hold"
            >
              <PauseCircle className="h-4 w-4 text-orange-600" />
            </Button>
          </div>
        </td>
      </tr>

      {/* Product Rows (shown when expanded) */}
      {group.isExpanded && group.designs.map(design => {
        const overdueStatus = isOverdue(design)
        const dispatchUrgency = getDispatchUrgency(design.dispatch_date)
        const isDraggingDesign = draggedDesignId === design.id
        const isOverDesign = dragOverDesignId === design.id
        const rowUrgencyClass =
          dispatchUrgency === 'critical'
            ? 'border-l-red-500 bg-red-50'
            : dispatchUrgency === 'warning'
            ? 'border-l-yellow-500 bg-yellow-50'
            : overdueStatus
            ? 'border-l-red-500 bg-red-50'
            : 'border-l-transparent hover:border-l-blue-500'
        return (
          <tr
            key={design.id}
            data-drag-id={design.id}
            className={`transition-all hover:bg-gray-50 border-l-4 cursor-move ${rowUrgencyClass} ${isDraggingDesign ? 'opacity-50' : ''} ${isOverDesign ? 'border-t-2 border-t-blue-400' : ''}`}
            draggable={true}
            onDragStart={(e) => {
              e.stopPropagation()
              onDesignDragStart(design.id)
            }}
            onDragOver={(e) => {
              e.stopPropagation()
              onDesignDragOver(e, design.id)
            }}
            onDrop={(e) => {
              e.stopPropagation()
              onDesignDrop(e, design.id, group.client_id)
            }}
            onDragEnd={onDesignDragEnd}
          >
            <td className="px-6 py-4">
              <div className="flex items-center gap-3 pl-7">
                <span
                  className="cursor-grab text-gray-400 touch-none flex-shrink-0"
                  style={{ touchAction: 'none' }}
                  title="Drag to reorder"
                  onTouchStart={(e) => designTouchDragHandlers.onTouchStart(e, design.id)}
                  onTouchMove={designTouchDragHandlers.onTouchMove}
                  onTouchEnd={designTouchDragHandlers.onTouchEnd}
                  onTouchCancel={designTouchDragHandlers.onTouchCancel}
                >
                  <GripVertical className="h-4 w-4" />
                </span>
                {/* Image Thumbnail */}
                <div className="flex items-center gap-1">
                  {design.images && design.images.length > 0 ? (
                    <div 
                      className="relative w-12 h-12 flex-shrink-0 rounded overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => onImageClick(design.images![0])}
                    >
                      <Image
                        src={design.images![0]}
                        alt={design.title}
                        fill
                        className="object-cover"
                        sizes="48px"
                      />
                    </div>
                  ) : (
                    <div 
                      className="w-12 h-12 flex-shrink-0 bg-gray-100 rounded flex items-center justify-center cursor-pointer hover:bg-gray-200 transition-colors"
                      onClick={() => onTileClick(design)}
                      title="Click to add images"
                    >
                      <ImageIcon className="h-5 w-5 text-gray-400" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onTileClick(design)
                    }}
                    className="w-7 h-7 flex-shrink-0 bg-blue-500 hover:bg-blue-600 text-white rounded flex items-center justify-center transition-colors shadow-sm"
                    title="Edit design"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-w-0 flex-1 cursor-pointer hover:text-blue-600" onClick={() => onTileClick(design)}>
                  <div className="text-sm font-medium text-gray-900 truncate hover:underline">
                    {design.title}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <SkuBadge sku={design.sku} />
                    <Badge
                      variant={design.type === 'Sampling' ? 'secondary' : 'default'}
                      className="text-xs"
                    >
                      {design.type}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-xs gap-1 flex items-center"
                      title="Days since this design was added to the dashboard"
                    >
                      <Clock className="h-3 w-3" />
                      {daysInProduction(design.created_at)}d
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-xs gap-1 flex items-center cursor-pointer ${design.price == null ? 'text-gray-400 border-dashed' : ''}`}
                      title={design.price != null ? 'Amount for this design. Click to edit.' : 'Amount not filled yet. Click to add.'}
                      onClick={(e) => {
                        e.stopPropagation()
                        onTileClick(design)
                      }}
                    >
                      <IndianRupee className="h-3 w-3" />
                      {design.price != null ? formatCurrency(design.price) : 'Add amount'}
                    </Badge>
                    {design.type === 'Production' && design.quantity > 1 && (
                      <Badge
                        variant="outline"
                        className="text-xs gap-1 flex items-center cursor-pointer"
                        title="Pieces completed out of total. Click to update."
                        onClick={(e) => {
                          e.stopPropagation()
                          onTileClick(design)
                        }}
                      >
                        <Package2 className="h-3 w-3" />
                        {design.completed_quantity || 0}/{design.quantity} pcs
                      </Badge>
                    )}
                    {design.dispatch_date && (
                      <Badge
                        variant="outline"
                        className={`text-xs gap-1 flex items-center cursor-pointer ${
                          dispatchUrgency === 'critical'
                            ? 'border-red-400 text-red-700 bg-red-50'
                            : dispatchUrgency === 'warning'
                            ? 'border-yellow-400 text-yellow-700 bg-yellow-50'
                            : ''
                        }`}
                        title="Dispatch date. Click to edit."
                        onClick={(e) => {
                          e.stopPropagation()
                          onTileClick(design)
                        }}
                      >
                        <Calendar className="h-3 w-3" />
                        {formatDisplayDate(design.dispatch_date)}
                      </Badge>
                    )}
                    {design.notes && design.notes.trim() && (
                      <span title="Has notes">
                        <FileText className="h-3 w-3 text-blue-500" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </td>
            {STAGES.map(stage => {
              const timing = STAGE_COLUMN_KEY[stage] ? getStageTiming(design, STAGE_COLUMN_KEY[stage]) : null
              return (
              <td key={stage} className="px-4 py-4 text-center">
                <div className="relative inline-block">
                <StatusIndicator
                  design={design}
                  stage={stage}
                  locked={stage !== 'Consultation' && !isConsultationDone(design)}
                  onUpdateStageStatus={(newState) => {
                    if (stage === 'Consultation' && newState === 'completed') {
                      onRequestConsultationComplete(design, stage)
                    } else if (stage === 'Stitching' && newState === 'completed') {
                      onRequestStitchingComplete(design, stage)
                    } else {
                      onUpdateStageStatus(design.id, stage, newState)
                    }
                  }}
                />
                {timing?.overdue && <StageDelayMarker timing={timing} className="absolute -top-1 -right-1 pointer-events-none" />}
                </div>
                {stage === 'Consultation' && !isConsultationDone(design) && (
                  <button
                    type="button"
                    ref={() => preloadConsultationImage(design)}
                    onClick={(e) => {
                      e.stopPropagation()
                      printConsultationSheet(group.client_name, design)
                    }}
                    className="ml-1.5 inline-flex h-6 w-6 items-center justify-center rounded border border-indigo-300 bg-indigo-50 text-indigo-700 align-middle hover:bg-indigo-100"
                    title="Print consultation sheet"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                )}
              </td>
              )
            })}
            <td className="px-4 py-4">
              <div className="flex items-center justify-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-2 bg-green-50 hover:bg-green-100 border-green-300 text-green-700"
                  onClick={() => onCompleteClick(design)}
                  title="Mark as completed"
                >
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-2 bg-red-50 hover:bg-red-100 border-red-300 text-red-700"
                  onClick={() => onDeleteClick(design)}
                  title="Remove design"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </td>
          </tr>
        )
      })}
    </>
  )
}

interface StatusIndicatorProps {
  design: Design
  stage: DesignStatus
  onUpdateStageStatus: (state: StageState) => void
  locked?: boolean
}

function StatusIndicator({ design, stage, onUpdateStageStatus, locked }: StatusIndicatorProps) {
  // Get the current state of this stage from stage_status
  const stageState: StageState = (design.stage_status?.[stage] as StageState) || 'vacant'

  // Define the cycle: vacant → not-needed → in-progress → completed → vacant
  const getNextState = (current: StageState): StageState => {
    switch (current) {
      case 'vacant':
        return 'not-needed'
      case 'not-needed':
        return 'in-progress'
      case 'in-progress':
        return 'completed'
      case 'completed':
        return 'vacant'
      default:
        return 'vacant'
    }
  }

  const handleClick = () => {
    const nextState = getNextState(stageState)
    onUpdateStageStatus(nextState)
  }

  if (locked) {
    return (
      <div
        className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] bg-gray-50 rounded-full cursor-not-allowed"
        title="Complete Consultation first"
      >
        <Lock className="h-4 w-4 text-gray-300" />
      </div>
    )
  }

  // Render based on state
  if (stageState === 'completed') {
    return (
      <button
        onClick={handleClick}
        className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] bg-green-100 rounded-full hover:opacity-80 transition-opacity cursor-pointer"
        title="Completed. Click to reset."
      >
        <span className="text-green-600 font-bold text-2xl">✓</span>
      </button>
    )
  }

  if (stageState === 'in-progress') {
    return (
      <button
        onClick={handleClick}
        className={`inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full ${STAGE_COLORS[stage]} hover:opacity-90 transition-opacity cursor-pointer stage-in-progress`}
        title="In Progress. Click to mark complete."
      >
        <span className="font-bold text-2xl">●</span>
      </button>
    )
  }

  if (stageState === 'not-needed') {
    return (
      <button
        onClick={handleClick}
        className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] bg-gray-300 rounded-full hover:bg-gray-400 transition-colors cursor-pointer"
        title="Not Needed. Click to mark in progress."
      >
        <span className="text-gray-600 font-bold text-2xl">−</span>
      </button>
    )
  }

  // vacant state
  return (
    <button
      onClick={handleClick}
      className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] bg-gray-100 rounded-full hover:bg-gray-200 transition-colors cursor-pointer"
      title="Not started. Click to mark not needed."
    >
      <span className="text-gray-400 text-xl">○</span>
    </button>
  )
}
