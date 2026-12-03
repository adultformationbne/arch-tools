<script>
	import { onMount, onDestroy } from 'svelte';
	import { Plus, Edit3, Trash2, Save, X, FileText, Video, Link, BookOpen, Upload, FileSpreadsheet, Presentation, Archive, Image, ChevronDown, ChevronRight, Loader2, GripVertical, Lock } from '$lib/icons';
	import SimplifiedRichTextEditor from './SimplifiedRichTextEditor.svelte';
	import MuxVideoPlayer from './MuxVideoPlayer.svelte';
	import VideoCaptions from './VideoCaptions.svelte';
	import PausePointsEditor from './PausePointsEditor.svelte';
	import PublicWatchToggle from './PublicWatchToggle.svelte';
	import VideoDownloadToggle from './VideoDownloadToggle.svelte';
	import ConfirmationModal from './ConfirmationModal.svelte';
	import AddMaterialModal from './AddMaterialModal.svelte';
	import { toastError, toastSuccess } from '$lib/utils/toast-helpers.js';
	import { normalizeUrl } from '$lib/utils/form-validator.js';
	import { getDndzone, noopDndzone } from '$lib/utils/resilient-dnd.js';
	import { tooltip } from '$lib/utils/tooltip.js';
	import { flip } from 'svelte/animate';

	// Dynamic DnD loading - falls back to static list if unavailable
	let dndzone = $state(noopDndzone);
	let dndAvailable = $state(false);

	onMount(async () => {
		const loadedDnd = await getDndzone();
		if (loadedDnd) {
			dndzone = loadedDnd;
			dndAvailable = true;
		}
	});

	let {
		supabase,
		materials = [],
		onMaterialsChange = () => {},
		allowNativeContent = true,
		allowDocumentUpload = true,
		moduleId = '1',
		sessionNumber = 1,
		sessionId = null,
		courseId = null,
		hubs = [],
		pausePointsEnabled = false,
		// Hub-leader courses: a Mux video can be shared on its own page
		publicWatchEnabled = false,
		// Hub-leader courses: leaders can be allowed to download a Mux video
		leaderDownloadEnabled = false,
		onSaveStatusChange = () => {}
	} = $props();

	/**
	 * @typedef {{
	 *   id: string,
	 *   type: string,
	 *   title: string,
	 *   content: string,
	 *   url: string,
	 *   order: number,
	 *   minRole: string,
	 *   hubIds: string[],
	 *   description: string,
	 *   availableEarly: boolean,
	 *   mux_status: string,
	 *   mux_playback_id: string,
	 *   mux_asset_id: string,
	 *   pausePoints?: { id: string, time: number, prompt: string }[],
	 *   publicWatchEnabled?: boolean,
	 *   leaderDownloadEnabled?: boolean
	 * }} EditingMaterial
	 */
	let editingMaterial = $state(/** @type {EditingMaterial | null} */ (null));
	let showRestrictions = $state(false);
	let showHubList = $state(false);
	let showDeleteConfirm = $state(false);
	let materialToDelete = $state(null);
	let showAddModal = $state(false);
	let expandedMaterialId = $state(null);

	// Drag-and-drop configuration
	const DND_FLIP_DURATION = 200;
	let draggableItems = $state([]);

	// Sync draggable items when materials prop changes
	$effect(() => {
		draggableItems = materials.map(m => ({ ...m }));
	});

	// Track which material was expanded before drag (to restore after)
	let expandedBeforeDrag = $state(null);

	// Drag-and-drop handlers
	const handleDndConsider = (e) => {
		// Close expanded accordion on drag start for cleaner UX
		if (e.detail.info.trigger === 'dragStarted' && expandedMaterialId) {
			expandedBeforeDrag = expandedMaterialId;
			expandedMaterialId = null;
		}
		draggableItems = e.detail.items;
	};

	const handleDndFinalize = async (e) => {
		draggableItems = e.detail.items;

		// Restore expanded accordion after drop
		if (expandedBeforeDrag) {
			expandedMaterialId = expandedBeforeDrag;
			expandedBeforeDrag = null;
		}

		// Update order numbers
		const reorderedMaterials = draggableItems.map((m, i) => ({
			...m,
			order: i + 1
		}));

		// Update parent immediately for responsiveness
		onMaterialsChange(reorderedMaterials);

		// Persist to database using batch endpoint
		try {
			const materialOrder = reorderedMaterials.map(m => m.id);

			const response = await fetch('/api/courses/module-materials/reorder', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					session_id: sessionId,
					material_order: materialOrder
				})
			});

			if (!response.ok) {
				const errorData = await response.json();
				toastError(`Failed to save order: ${errorData.message || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('Error updating material order:', error);
			toastError('Failed to save new order');
		}
	};

	// Material types for editing (without embed) - derived from props
	const materialTypes = $derived([
		{ value: 'video', label: 'YouTube Video', icon: Video },
		{ value: 'mux_video', label: 'Video Upload', icon: Upload },
		{ value: 'link', label: 'Link', icon: Link },
		...(allowNativeContent ? [{ value: 'native', label: 'Document', icon: BookOpen }] : []),
		...(allowDocumentUpload ? [{ value: 'upload', label: 'Upload File', icon: Upload }] : [])
	]);

	// Detect file type from URL and return appropriate icon
	const getFileTypeIcon = (url) => {
		if (!url) return Link;
		const urlLower = url.toLowerCase();

		if (urlLower.endsWith('.pdf')) return FileText;
		if (urlLower.match(/\.(doc|docx)$/)) return FileText;
		if (urlLower.match(/\.(xls|xlsx|csv)$/)) return FileSpreadsheet;
		if (urlLower.match(/\.(ppt|pptx)$/)) return Presentation;
		if (urlLower.match(/\.(zip|rar|7z|tar|gz)$/)) return Archive;
		if (urlLower.match(/\.(jpg|jpeg|png|gif|svg|webp|bmp)$/)) return Image;

		return Link;
	};

	const getMaterialIcon = (type, url = '') => {
		if (type === 'video') return Video;
		if (type === 'mux_video') return Video;
		if (type === 'native') return BookOpen;
		if (type === 'embed') return FileText; // Legacy support
		if (type === 'upload') return Upload;
		if (type === 'link') return getFileTypeIcon(url);
		if (type === 'document') return getFileTypeIcon(url);
		return Link;
	};

	// Get type badge - use consistent course styling
	const getTypeBadgeClass = () => {
		return 'type-badge';
	};

	// Get type label
	const getTypeLabel = (type) => {
		switch (type) {
			case 'video': return 'YouTube';
			case 'mux_video': return 'Video';
			case 'native': return 'Document';
			case 'embed': return 'Embed';
			case 'link': return 'Link';
			case 'upload': return 'File';
			default: return 'Link';
		}
	};

	const getFieldId = (prefix, unique) => `${prefix}-${unique ?? 'value'}`;

	// Extract YouTube video ID from various URL formats
	const getYouTubeVideoId = (url) => {
		if (!url) return null;
		const patterns = [
			/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/live\/)([^&\n?#]+)/,
			/youtube\.com\/shorts\/([^&\n?#]+)/
		];
		for (const pattern of patterns) {
			const match = url.match(pattern);
			if (match) return match[1];
		}
		return null;
	};

	const toggleExpanded = (materialId) => {
		expandedMaterialId = expandedMaterialId === materialId ? null : materialId;
	};

	const startEditMaterial = (material) => {
		const hubIds = Array.isArray(material.hubIds) ? [...material.hubIds] : [];
		const minRole = material.minRole || 'participant';
		showRestrictions = minRole === 'coordinator' || hubIds.length > 0;
		showHubList = hubIds.length > 0;
		editingMaterial = { ...material, minRole, hubIds, availableEarly: material.availableEarly ?? false };
		expandedMaterialId = material.id;
	};

	const saveEditMaterial = async () => {
		if (!editingMaterial) return;
		const editing = editingMaterial;

		try {
			onSaveStatusChange(true, 'Updating material...');

			// Normalize URLs for video and link types
			const content = (editing.type === 'native' || editing.type === 'embed')
				? editing.content
				: normalizeUrl(editing.url);

			const response = await fetch('/api/courses/module-materials', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: editing.id,
					type: editing.type,
					title: editing.title,
					content: content,
					display_order: editing.order,
					min_role: editing.minRole,
					hub_ids: editing.hubIds,
					available_early: editing.availableEarly ?? false
				})
			});

			if (response.ok) {
				const { material } = await response.json();

				const updatedMaterialForUI = {
					id: material.id,
					type: material.type,
					title: material.title,
					url: (material.type === 'native' || material.type === 'embed') ? '' : material.content,
					content: (material.type === 'native' || material.type === 'embed') ? material.content : '',
					description: editing.description,
					order: material.display_order,
					minRole: material.min_role || 'participant',
					hubIds: editing.hubIds,
					availableEarly: material.available_early ?? false,
					mux_status: editing.mux_status,
					mux_playback_id: editing.mux_playback_id,
					mux_asset_id: editing.mux_asset_id,
					pausePoints: editing.pausePoints ?? [],
					publicWatchEnabled: material.public_watch_enabled ?? editing.publicWatchEnabled ?? false,
					leaderDownloadEnabled: material.leader_download_enabled ?? editing.leaderDownloadEnabled ?? false
				};

				const updatedMaterials = materials.map(m =>
					m.id === editing.id ? updatedMaterialForUI : m
				);
				onMaterialsChange(updatedMaterials);
				editingMaterial = null;

				onSaveStatusChange(false, 'Saved');
				setTimeout(() => onSaveStatusChange(false, ''), 1000);
				toastSuccess('Material updated');
			} else {
				const errorData = await response.json();
				toastError(`Failed to update material: ${errorData.error}`);
				onSaveStatusChange(false, 'Save failed');
			}
		} catch (error) {
			console.error('Error updating material:', error);
			toastError('Failed to update material');
			onSaveStatusChange(false, 'Save failed');
		}
	};

	const cancelEditMaterial = () => {
		editingMaterial = null;
	};

	const confirmDelete = (materialId) => {
		materialToDelete = materialId;
		showDeleteConfirm = true;
	};

	const deleteMaterial = async () => {
		const materialId = materialToDelete;
		showDeleteConfirm = false;
		materialToDelete = null;

		if (!materialId) return;

		try {
			onSaveStatusChange(true, 'Deleting material...');

			const response = await fetch('/api/courses/module-materials', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: materialId })
			});

			if (response.ok) {
				const updatedMaterials = materials.filter(m => m.id !== materialId);
				onMaterialsChange(updatedMaterials);
				onSaveStatusChange(false, 'Deleted');
				setTimeout(() => onSaveStatusChange(false, ''), 1000);
			} else {
				const errorData = await response.json();
				toastError(`Failed to delete material: ${errorData.error}`);
				onSaveStatusChange(false, 'Delete failed');
			}
		} catch (error) {
			console.error('Error deleting material:', error);
			toastError('Failed to delete material');
			onSaveStatusChange(false, 'Delete failed');
		}
	};


	// Track which materials are being polled
	let pollingMaterials = $state(/** @type {Set<string>} */ (new Set()));

	/**
	 * Live Mux processing detail per material id (from /api/courses/mux/sync; not stored).
	 * @type {Record<string, { stage: string, percent: number | null, captions: string | null, startedAt: number, stalled?: boolean }>}
	 */
	let muxProgress = $state({});
	let destroyed = false;
	onDestroy(() => { destroyed = true; });

	// Auto-poll for processing videos (also re-checks any left as "processing" from a past session)
	$effect(() => {
		const processingMaterials = materials.filter(
			m => m.type === 'mux_video' && m.mux_status === 'processing'
		);

		for (const material of processingMaterials) {
			if (!pollingMaterials.has(material.id)) {
				pollingMaterials.add(material.id);
				pollingMaterials = new Set(pollingMaterials);
				pollMuxStatus(material.id);
			}
		}
	});

	const stopPolling = (materialId) => {
		pollingMaterials.delete(materialId);
		pollingMaterials = new Set(pollingMaterials);
	};

	// Long videos can take well over half an hour, so poll every 5s for the first
	// 2 minutes, then every 15s, for up to 3 hours before offering a manual re-check.
	const POLL_FAST_MS = 5000;
	const POLL_SLOW_MS = 15000;
	const POLL_FAST_FOR_MS = 2 * 60 * 1000;
	const POLL_GIVE_UP_MS = 3 * 60 * 60 * 1000;

	const pollMuxStatus = async (materialId) => {
		const startedAt = Date.now();
		muxProgress[materialId] = {
			...(muxProgress[materialId] ?? { stage: 'waiting', percent: null, captions: null }),
			startedAt,
			stalled: false
		};

		const poll = async () => {
			if (destroyed) return;

			try {
				const response = await fetch('/api/courses/mux/sync', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ material_id: materialId })
				});
				if (response.ok) {
					const { material: updated, progress } = await response.json();
					if (progress) {
						muxProgress[materialId] = { ...muxProgress[materialId], ...progress };
					}
					if (updated) {
						const current = materials.find(m => m.id === materialId);
						// Only push a change upwards when something actually changed
						if (
							current &&
							(current.mux_status !== updated.mux_status ||
								current.mux_playback_id !== updated.mux_playback_id ||
								current.mux_asset_id !== updated.mux_asset_id)
						) {
							onMaterialsChange(materials.map(m =>
								m.id === materialId
									? {
										...m,
										mux_status: updated.mux_status,
										mux_playback_id: updated.mux_playback_id,
										mux_asset_id: updated.mux_asset_id
									}
									: m
							));
						}

						if (updated.mux_status === 'ready') {
							toastSuccess(`"${current?.title ?? 'Video'}" is ready`);
							stopPolling(materialId);
							return;
						} else if (updated.mux_status === 'errored') {
							toastError('Video processing failed');
							stopPolling(materialId);
							return;
						}
					}
				}
			} catch (error) {
				console.error('Failed to poll status:', error);
			}

			const elapsed = Date.now() - startedAt;
			if (elapsed < POLL_GIVE_UP_MS) {
				setTimeout(poll, elapsed < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS);
			} else {
				muxProgress[materialId] = { ...muxProgress[materialId], stalled: true };
				stopPolling(materialId);
			}
		};

		poll();
	};

	const recheckMux = (materialId) => {
		if (!pollingMaterials.has(materialId)) {
			pollingMaterials.add(materialId);
			pollingMaterials = new Set(pollingMaterials);
			pollMuxStatus(materialId);
		}
	};

	/** Short, human description of where Mux is up to */
	const muxStageLabel = (materialId) => {
		const p = muxProgress[materialId];
		if (!p) return 'Checking with Mux…';
		if (p.stalled) return 'Still processing — status not confirmed';
		if (p.stage === 'transcoding') return p.percent != null ? `Encoding ${p.percent}%` : 'Encoding…';
		if (p.stage === 'ingesting') return 'Mux is receiving the video…';
		if (p.stage === 'completed') return 'Finishing up…';
		return 'Waiting for Mux to start…';
	};

	/** Overall 0-100 for the bar: receiving = first 5%, encoding fills the rest */
	const muxOverallPercent = (materialId) => {
		const p = muxProgress[materialId];
		if (!p) return 0;
		if (p.stage === 'completed') return 100;
		if (p.stage === 'transcoding') return 5 + Math.round(((p.percent ?? 0) / 100) * 95);
		if (p.stage === 'ingesting') return 3;
		return 0;
	};

	const formatElapsed = (startedAt) => {
		const mins = Math.floor((Date.now() - startedAt) / 60000);
		return mins < 1 ? 'just now' : `${mins} min`;
	};

	// Re-render the elapsed time once a minute while anything is processing
	let clockTick = $state(0);
	$effect(() => {
		if (pollingMaterials.size === 0) return;
		const t = setInterval(() => clockTick++, 30000);
		return () => clearInterval(t);
	});

	const handleMaterialAdded = (newMaterial) => {
		onMaterialsChange([...materials, newMaterial]);
	};
</script>

<div class="bg-white rounded-2xl p-6 shadow-sm">
	<div class="flex items-center justify-between mb-6">
		<h2 class="text-xl font-bold text-gray-800">Materials</h2>
		<button
			onclick={() => showAddModal = true}
			class="btn-primary flex items-center gap-2 px-4 py-2 font-semibold rounded-lg text-white transition-colors hover:opacity-90"
		>
			<Plus size="18" />
			Add Material
		</button>
	</div>

	<!-- Materials List (Accordion Style with Drag-and-Drop) -->
	<!-- key block forces re-render when DnD loads -->
	{#key dndAvailable}
	<div
		class="space-y-2"
		use:dndzone={{
			items: draggableItems,
			flipDurationMs: DND_FLIP_DURATION,
			dropTargetStyle: { outline: 'none', background: 'rgba(0,0,0,0.02)', borderRadius: '0.5rem' },
			dragDisabled: !dndAvailable
		}}
		onconsider={handleDndConsider}
		onfinalize={handleDndFinalize}
	>
		{#each draggableItems as material, index (material.id)}
			{@const MaterialIcon = getMaterialIcon(material.type, material.url)}
			{@const isExpanded = expandedMaterialId === material.id}
			{@const isEditing = editingMaterial && editingMaterial.id === material.id}
			{@const isProcessing = material.type === 'mux_video' && material.mux_status === 'processing'}

			<div
				class="material-item border border-gray-200 rounded-lg transition-shadow hover:shadow-sm bg-white"
				style="overflow: clip;"
				animate:flip={{ duration: DND_FLIP_DURATION }}
			>
				<!-- Material Row (Collapsed) -->
				<div
					class="flex items-center gap-2 p-3 cursor-pointer hover:bg-gray-50 transition-colors group"
					onclick={() => !isEditing && toggleExpanded(material.id)}
					onkeydown={(e) => e.key === 'Enter' && !isEditing && toggleExpanded(material.id)}
					role="button"
					tabindex="0"
				>
					<!-- Drag Handle (only shown when DnD is available) -->
					{#if dndAvailable}
					<div
						class="drag-handle flex-shrink-0 cursor-grab active:cursor-grabbing p-1 text-gray-400 opacity-40 group-hover:opacity-100 hover:text-gray-600 transition-opacity"
						onclick={(e) => e.stopPropagation()}
						onkeydown={(e) => e.stopPropagation()}
						role="button"
						tabindex="0"
						aria-label="Drag to reorder {material.title}"
						title="Drag to reorder"
					>
						<GripVertical size="16" />
					</div>
					{/if}

					<!-- Expand/Collapse Icon -->
					<div class="text-gray-400">
						{#if isExpanded}
							<ChevronDown size="18" />
						{:else}
							<ChevronRight size="18" />
						{/if}
					</div>

					<!-- Material Icon -->
					<div class="flex-shrink-0 material-icon">
						{#if isProcessing}
							<Loader2 size="20" class="animate-spin" style="color: var(--course-accent-light, #c59a6b);" />
						{:else}
							<MaterialIcon size="20" style="color: var(--course-accent-light, #c59a6b);" />
						{/if}
					</div>

					<!-- Title & Type Badge -->
					<div class="flex-1 min-w-0">
						<div class="flex items-center gap-2">
							<span class="font-medium text-gray-800 truncate">{material.title}</span>
							<span class="px-2 py-0.5 text-xs font-medium rounded-full {getTypeBadgeClass()}">
								{getTypeLabel(material.type)}
							</span>
							{#if material.minRole === 'coordinator' || material.hubIds?.length > 0}
								{@const label = [
									material.minRole === 'coordinator' ? 'Coordinator only' : '',
									material.hubIds?.length > 0 ? hubs.filter(h => material.hubIds.includes(h.id)).map(h => h.name).join(', ') || `${material.hubIds.length} hub${material.hubIds.length !== 1 ? 's' : ''}` : ''
								].filter(Boolean).join(' · ')}
								<span use:tooltip={label}>
									<Lock size="13" class="text-gray-400" />
								</span>
							{/if}
							{#if material.availableEarly}
								<span use:tooltip={"Shown in previous session"} class="px-1.5 py-0.5 text-[10px] font-medium rounded bg-blue-100 text-blue-700">Early</span>
							{/if}
						</div>
						{#if isProcessing}
							<p class="text-xs text-gray-500 mt-0.5">{muxStageLabel(material.id)}</p>
						{/if}
					</div>

					<!-- Actions -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
								<div class="flex items-center gap-1" onkeydown={(e) => e.stopPropagation()}>
						<button
							onclick={() => startEditMaterial(material)}
							class="p-1.5 text-gray-400 hover:text-blue-600 transition-colors"
							title="Edit"
						>
							<Edit3 size="16" />
						</button>
						<button
							onclick={() => confirmDelete(material.id)}
							class="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
							title="Delete"
						>
							<Trash2 size="16" />
						</button>
					</div>
				</div>

				<!-- Expanded Content -->
				{#if isExpanded}
					<div class="border-t border-gray-100 bg-gray-50 p-4">
						{#if isEditing && editingMaterial}
							<!-- Edit Form -->
							<div class="space-y-4 bg-white p-4 rounded-lg">
								<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div>
										<label
											for={getFieldId('edit-material-type', material.id)}
											class="block text-sm font-semibold text-gray-700 mb-1"
										>Type</label>
										<select
											id={getFieldId('edit-material-type', material.id)}
											bind:value={editingMaterial.type}
											class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
										>
											{#each materialTypes as type}
												<option value={type.value}>{type.label}</option>
											{/each}
										</select>
									</div>
									<div>
										<label
											for={getFieldId('edit-material-title', material.id)}
											class="block text-sm font-semibold text-gray-700 mb-1"
										>Title</label>
										<input
											id={getFieldId('edit-material-title', material.id)}
											bind:value={editingMaterial.title}
											type="text"
											class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
										/>
									</div>
								</div>

								{#if editingMaterial.type === 'native'}
									<div>
										<span
											id={getFieldId('edit-material-content-label', material.id)}
											class="block text-sm font-semibold text-gray-700 mb-1"
										>Content</span>
										<SimplifiedRichTextEditor
											editorId={getFieldId('edit-material-content', material.id)}
											labelledBy={getFieldId('edit-material-content-label', material.id)}
											bind:content={editingMaterial.content}
											placeholder="Enter your content..."
										/>
									</div>
								{:else if editingMaterial.type !== 'mux_video'}
									<div>
										<label
											for={getFieldId('edit-material-url', material.id)}
											class="block text-sm font-semibold text-gray-700 mb-1"
										>URL</label>
										<input
											id={getFieldId('edit-material-url', material.id)}
											bind:value={editingMaterial.url}
											type="text"
											placeholder="example.com or https://example.com"
											class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
										/>
									</div>
									{#if editingMaterial.type === 'link'}
										<div>
											<label
												for={getFieldId('edit-material-description', material.id)}
												class="block text-sm font-semibold text-gray-700 mb-1"
											>Description <span class="font-normal text-gray-500">(optional)</span></label>
											<textarea
												id={getFieldId('edit-material-description', material.id)}
												bind:value={editingMaterial.description}
												placeholder="Brief description of this link..."
												rows="2"
												class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
											></textarea>
										</div>
									{/if}
								{/if}

								<div class="space-y-2 border-t pt-3">
									<label class="flex items-center gap-2 cursor-pointer">
										<input
											type="checkbox"
											checked={showRestrictions}
											onchange={(e) => {
												showRestrictions = e.currentTarget.checked;
												if (!e.currentTarget.checked && editingMaterial) {
													editingMaterial.minRole = 'participant';
													editingMaterial.hubIds = [];
													showHubList = false;
												}
											}}
											class="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
										/>
										<span class="text-sm font-semibold text-gray-700">Restrict visibility</span>
										<span class="text-xs text-gray-400">(default: everyone)</span>
									</label>

									{#if showRestrictions}
										<div class="ml-5 space-y-2">
											<label class="flex items-center gap-2 cursor-pointer">
												<input
													type="checkbox"
													checked={editingMaterial.minRole === 'coordinator'}
													onchange={(e) => {
														if (!editingMaterial) return;
														editingMaterial.minRole = e.currentTarget.checked ? 'coordinator' : 'participant';
													}}
													class="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
												/>
												<span class="text-sm text-gray-700">Hub coordinators only</span>
											</label>

											{#if hubs.length > 0}
												<label class="flex items-center gap-2 cursor-pointer">
													<input
														type="checkbox"
														checked={showHubList}
														onchange={(e) => {
															showHubList = e.currentTarget.checked;
															if (!e.currentTarget.checked && editingMaterial) {
																editingMaterial.hubIds = [];
															}
														}}
														class="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
													/>
													<span class="text-sm text-gray-700">Specific hubs</span>
												</label>

												{#if showHubList}
													<div class="ml-5 space-y-1 max-h-36 overflow-y-auto border border-gray-200 rounded-lg p-2">
														{#each hubs as hub}
															<label class="flex items-center gap-2 cursor-pointer">
																<input
																	type="checkbox"
																	checked={editingMaterial.hubIds.includes(hub.id)}
																	onchange={(e) => {
																		if (!editingMaterial) return;
																		if (e.currentTarget.checked) {
																			editingMaterial.hubIds = [...editingMaterial.hubIds, hub.id];
																		} else {
																			editingMaterial.hubIds = editingMaterial.hubIds.filter(id => id !== hub.id);
																		}
																	}}
																	class="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
																/>
																<span class="text-sm text-gray-700">{hub.name}</span>
															</label>
														{/each}
													</div>
												{/if}
											{/if}
										</div>
									{/if}
								</div>

								{#if sessionNumber > 0}
									<div class="border-t pt-3">
										<label class="flex items-center gap-2 cursor-pointer">
											<input
												type="checkbox"
												checked={editingMaterial.availableEarly}
												onchange={(e) => {
													if (!editingMaterial) return;
													editingMaterial.availableEarly = e.currentTarget.checked;
												}}
												class="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
											/>
											<span class="text-sm font-semibold text-gray-700">Show in previous session</span>
											<span class="text-xs text-gray-400">(appears as "For next session" for participants)</span>
										</label>
									</div>
								{/if}

								<div class="flex gap-2 pt-2">
									<button
										onclick={saveEditMaterial}
										class="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700"
									>
										<Save size="16" />
										Save
									</button>
									<button
										onclick={cancelEditMaterial}
										class="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg font-medium hover:bg-gray-600"
									>
										<X size="16" />
										Cancel
									</button>
								</div>
							</div>
						{:else}
							<!-- Preview Content -->
							{#if material.type === 'video' && material.url}
								{@const videoId = getYouTubeVideoId(material.url)}
								{#if videoId}
									<div class="aspect-video max-w-2xl rounded-lg overflow-hidden bg-black">
										<iframe
											src="https://www.youtube.com/embed/{videoId}"
											title={material.title}
											frameborder="0"
											allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
											allowfullscreen
											class="w-full h-full"
										></iframe>
									</div>
								{/if}
							{:else if material.type === 'mux_video'}
								{#if material.mux_status === 'ready' && material.mux_playback_id && pausePointsEnabled}
									<PausePointsEditor
										{material}
										onSaved={(pausePoints) =>
											onMaterialsChange(materials.map((m) => (m.id === material.id ? { ...m, pausePoints } : m)))}
									/>
								{:else if material.mux_status === 'ready' && material.mux_playback_id}
									<div class="max-w-2xl">
										<MuxVideoPlayer
											playbackId={material.mux_playback_id}
											title={material.title}
											track={false}
											status={material.mux_status}
										/>
									</div>
								{:else if material.mux_status === 'processing'}
									{@const p = muxProgress[material.id]}
									{@const stageIdx = !p || p.stage === 'waiting' ? 0 : p.stage === 'ingesting' ? 1 : p.stage === 'transcoding' ? 2 : 3}
									<div class="max-w-2xl p-4 rounded-lg border border-gray-200 bg-white">
										<div class="flex items-center justify-between text-sm">
											<span class="font-medium text-gray-800">{muxStageLabel(material.id)}</span>
											<span class="text-xs text-gray-500">
												{#key clockTick}{p?.startedAt ? `Checking · ${formatElapsed(p.startedAt)}` : ''}{/key}
											</span>
										</div>
										<div class="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
											<div
												class="h-full transition-all duration-500"
												style="width: {muxOverallPercent(material.id)}%; background: var(--course-accent-light, #c59a6b);"
											></div>
										</div>
										<ol class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
											{#each ['Uploaded', 'Received by Mux', 'Encoding', 'Ready to play'] as label, i}
												<li class="flex items-center gap-1 {i <= stageIdx ? 'text-gray-800' : 'text-gray-400'}">
													{#if i < stageIdx || i === 0}
														<span class="text-green-600">✓</span>
													{:else if i === stageIdx}
														<Loader2 size="12" class="animate-spin" />
													{:else}
														<span>○</span>
													{/if}
													{label}
												</li>
											{/each}
										</ol>
										<p class="mt-3 text-xs text-gray-500">
											Long videos can take 10–30 minutes. You can leave this page; it carries on in the background and is re-checked when you come back.
										</p>
										{#if p?.stalled}
											<button
												type="button"
												onclick={() => recheckMux(material.id)}
												class="mt-2 text-xs font-medium text-gray-700 underline hover:text-gray-900"
											>
												Check again
											</button>
										{/if}
									</div>
								{:else if material.mux_status === 'errored'}
									<div class="text-red-600">Video processing failed</div>
								{/if}

								{#if material.mux_status === 'ready' && material.mux_playback_id}
									<VideoCaptions {material} />
								{/if}

								{#if publicWatchEnabled && material.mux_status === 'ready' && material.mux_playback_id}
									<PublicWatchToggle
										{material}
										onSaved={(on) =>
											onMaterialsChange(materials.map((m) => (m.id === material.id ? { ...m, publicWatchEnabled: on } : m)))}
									/>
								{/if}

								{#if leaderDownloadEnabled && material.mux_status === 'ready' && material.mux_playback_id}
									<VideoDownloadToggle
										{material}
										onSaved={(on) =>
											onMaterialsChange(materials.map((m) => (m.id === material.id ? { ...m, leaderDownloadEnabled: on } : m)))}
									/>
								{/if}
							{:else if material.type === 'native' && material.content}
								<div class="content-preview max-w-none">
									{@html material.content}
								</div>
							{:else if material.type === 'embed' && material.content}
								<div class="aspect-video max-w-2xl rounded-lg overflow-hidden">
									{@html material.content}
								</div>
							{:else if material.url}
								<a
									href={material.url}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 hover:underline"
								>
									<Link size="16" />
									{material.url}
								</a>
							{/if}

							{#if material.description}
								<p class="text-sm text-gray-500 mt-3">{material.description}</p>
							{/if}
						{/if}
					</div>
				{/if}
			</div>
		{/each}

		{#if materials.length === 0}
			<div class="text-center py-12 text-gray-500">
				<FileText size="48" class="mx-auto mb-3 opacity-50" />
				<p class="text-lg font-medium">No materials added yet</p>
				<p class="text-sm mt-1">Click "Add Material" to get started</p>
			</div>
		{/if}
	</div>
	{/key}
</div>

<!-- Add Material Modal -->
<AddMaterialModal
	{supabase}
	isOpen={showAddModal}
	{sessionId}
	{courseId}
	{sessionNumber}
	{hubs}
	materialsCount={materials.length}
	onClose={() => showAddModal = false}
	onMaterialAdded={handleMaterialAdded}
/>

<!-- Delete Confirmation Modal -->
<ConfirmationModal
	show={showDeleteConfirm}
	title="Delete Material"
	confirmText="Delete"
	cancelText="Cancel"
	onConfirm={deleteMaterial}
	onCancel={() => {
		showDeleteConfirm = false;
		materialToDelete = null;
	}}
>
	<p>Are you sure you want to delete this material? This action cannot be undone.</p>
</ConfirmationModal>

<style>
	.btn-primary {
		background-color: var(--course-accent-light, #c59a6b);
	}

	.type-badge {
		background-color: color-mix(in srgb, var(--course-accent-light, #c59a6b) 15%, white);
		color: var(--course-accent-dark, #334642);
	}

	.coordinator-badge {
		background-color: color-mix(in srgb, var(--course-accent-dark, #334642) 15%, white);
		color: var(--course-accent-dark, #334642);
	}

	/* Native content preview styling */
	.content-preview :global(h1) {
		font-size: 1.5rem;
		font-weight: 700;
		margin-bottom: 0.75rem;
		margin-top: 1rem;
		color: #111827;
		line-height: 1.3;
	}

	.content-preview :global(h2) {
		font-size: 1.25rem;
		font-weight: 700;
		margin-bottom: 0.5rem;
		margin-top: 1rem;
		color: #374151;
		line-height: 1.3;
	}

	.content-preview :global(h3) {
		font-size: 1.125rem;
		font-weight: 600;
		margin-bottom: 0.5rem;
		margin-top: 0.75rem;
		color: #374151;
	}

	.content-preview :global(p) {
		font-size: 0.95rem;
		line-height: 1.6;
		margin-bottom: 0.75rem;
		color: #374151;
	}

	.content-preview :global(ul),
	.content-preview :global(ol) {
		margin-bottom: 0.75rem;
		margin-left: 1.25rem;
		padding: 0;
	}

	.content-preview :global(ul) {
		list-style-type: disc;
	}

	.content-preview :global(ol) {
		list-style-type: decimal;
	}

	.content-preview :global(li) {
		font-size: 0.95rem;
		color: #374151;
		line-height: 1.6;
		margin-bottom: 0.25rem;
	}

	.content-preview :global(strong) {
		font-weight: 600;
		color: var(--course-accent-dark, #334642);
	}

	.content-preview :global(em) {
		font-style: italic;
	}

	.content-preview :global(blockquote) {
		border-left: 3px solid var(--course-accent-dark, #334642);
		padding-left: 0.75rem;
		margin: 0.75rem 0;
		color: #6b7280;
		font-style: italic;
	}

	.content-preview :global(a) {
		color: #2563eb;
		text-decoration: underline;
	}

	.content-preview :global(a:hover) {
		color: #1d4ed8;
	}

	/* Drag-and-drop styles */
	.material-item {
		touch-action: none;
	}

	:global(.material-item[aria-grabbed="true"]) {
		opacity: 0.9;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
	}

	:global(.material-item.svelte-dnd-zone-dragged) {
		opacity: 0.4;
	}
</style>
