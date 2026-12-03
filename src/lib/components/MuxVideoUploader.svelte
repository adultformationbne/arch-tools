<script>
	/**
	 * MuxVideoUploader Component
	 *
	 * Handles video upload to Mux using Direct Upload.
	 * Shows drop zone immediately - no click to initialize.
	 * Falls back gracefully if Mux SDK fails to load.
	 *
	 * The mux-uploader element does the chunked upload; its own progress bar and status
	 * text are switched off and replaced with one panel showing the file, bytes sent,
	 * speed and time remaining. If the component is destroyed mid-upload (e.g. the modal
	 * is closed) the upload is aborted, so it can never finish later against a reset form.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { Loader2, CheckCircle, AlertCircle, Upload, FileText } from '$lib/icons';
	import { toastError } from '$lib/utils/toast-helpers.js';

	let muxLoaded = $state(false);
	let muxLoadError = $state(false);

	onMount(async () => {
		try {
			await import('@mux/mux-uploader');
			muxLoaded = true;
		} catch (err) {
			console.warn('Mux uploader failed to load:', err.message);
			muxLoadError = true;
		}
	});

	let {
		sessionId = null,
		onFileSelected = (data) => {},
		onUploadingChange = (uploading) => {},
		onProgress = (percent) => {},
		onUploadComplete = (data) => {},
		onError = (error) => {},
		disabled = false
	} = $props();

	let uploadUrl = $state(null);
	let uploadId = $state(null);
	let isLoading = $state(true);
	let uploadProgress = $state(0);
	let uploading = $state(false);
	let paused = $state(false);
	let uploadComplete = $state(false);
	/** @type {string | null} */
	let uploadError = $state(null);
	/** @type {any} */
	let uploaderElement = $state(null);

	let file = $state(/** @type {File | null} */ (null));
	let bytesPerSecond = $state(0);
	// Recent [time, bytes] samples, used to smooth the speed reading
	/** @type {Array<[number, number]>} */
	let samples = [];

	const bytesSent = $derived(file ? Math.min(file.size, (uploadProgress / 100) * file.size) : 0);
	const secondsLeft = $derived(
		file && bytesPerSecond > 0 ? Math.max(0, (file.size - bytesSent) / bytesPerSecond) : null
	);

	// Initialize upload URL immediately when sessionId is available
	$effect(() => {
		if (sessionId && !uploadUrl && !uploadComplete) {
			initUpload();
		}
	});

	onDestroy(() => {
		if (uploading) {
			try {
				uploaderElement?.upload?.abort();
			} catch (err) {
				console.warn('Could not abort Mux upload:', err);
			}
		}
	});

	function setUploading(value) {
		uploading = value;
		onUploadingChange(value);
	}

	const initUpload = async () => {
		if (!sessionId) {
			uploadError = 'Session ID is required';
			isLoading = false;
			return;
		}

		isLoading = true;
		uploadError = null;

		try {
			const response = await fetch('/api/courses/mux/upload-url', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ session_id: sessionId })
			});

			if (!response.ok) {
				const errorData = await response.json();
				throw new Error(errorData.error || 'Failed to get upload URL');
			}

			const data = await response.json();
			uploadUrl = data.uploadUrl;
			uploadId = data.uploadId;
		} catch (error) {
			uploadError = error.message;
			onError(error);
			toastError(error.message);
		} finally {
			isLoading = false;
		}
	};

	const handleUploadStart = (e) => {
		file = e.detail?.file ?? null;
		uploadProgress = 0;
		bytesPerSecond = 0;
		samples = [[performance.now(), 0]];
		paused = false;
		setUploading(true);
		onFileSelected({ file, uploadId });
	};

	const handleProgress = (e) => {
		// mux-uploader reports progress as a percentage (0-100)
		const percent = Math.min(100, Math.max(0, Number(e.detail) || 0));
		uploadProgress = percent;
		onProgress(Math.round(percent));

		if (file) {
			const now = performance.now();
			samples.push([now, (percent / 100) * file.size]);
			// Keep ~20s of history for a steady reading
			while (samples.length > 2 && now - samples[0][0] > 20000) samples.shift();
			const [t0, b0] = samples[0];
			const elapsed = (now - t0) / 1000;
			if (elapsed > 1) bytesPerSecond = (samples[samples.length - 1][1] - b0) / elapsed;
		}
	};

	const handleUploadSuccess = () => {
		uploadComplete = true;
		uploadProgress = 100;
		setUploading(false);
		onUploadComplete({ uploadId, file });
	};

	const handleError = (e) => {
		const errorMessage = e.detail?.message || 'Upload failed';
		uploadError = errorMessage;
		setUploading(false);
		onError(new Error(errorMessage));
		toastError(errorMessage);
	};

	const togglePause = () => {
		if (!uploaderElement?.upload) return;
		uploaderElement.paused = !uploaderElement.paused;
		paused = uploaderElement.paused;
		// Restart the speed estimate after a pause
		samples = [[performance.now(), bytesSent]];
		bytesPerSecond = 0;
	};

	const retryInit = () => {
		// A Mux upload URL can only be used once, so start again with a fresh one
		uploadError = null;
		uploadUrl = null;
		file = null;
		uploadProgress = 0;
		initUpload();
	};

	function formatBytes(bytes) {
		if (!bytes) return '0 MB';
		if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
		return `${Math.round(bytes / 1024 ** 2)} MB`;
	}

	function formatDuration(seconds) {
		if (seconds == null) return 'estimating…';
		if (seconds < 60) return 'under a minute left';
		const mins = Math.round(seconds / 60);
		if (mins < 60) return `about ${mins} min left`;
		const h = Math.floor(mins / 60);
		return `about ${h} h ${mins % 60} min left`;
	}
</script>

<div class="mux-uploader-container">
	{#if muxLoadError}
		<!-- Fallback when Mux uploader fails to load -->
		<div class="w-full p-8 border-2 border-dashed border-amber-300 rounded-xl bg-amber-50">
			<div class="flex flex-col items-center gap-3">
				<Upload size="32" class="text-amber-500" />
				<span class="font-medium text-amber-700">Video upload unavailable</span>
				<span class="text-sm text-amber-600">Please try refreshing the page or contact support</span>
			</div>
		</div>
	{:else if !muxLoaded || isLoading}
		<div class="w-full p-8 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50">
			<div class="flex flex-col items-center gap-3">
				<Loader2 size="32" class="animate-spin text-gray-400" />
				<span class="font-medium text-gray-600">{muxLoaded ? 'Preparing upload…' : 'Loading uploader…'}</span>
			</div>
		</div>
	{:else if uploadError}
		<!-- Error state -->
		<div class="w-full p-6 border-2 border-red-300 rounded-xl bg-red-50">
			<div class="flex flex-col items-center gap-2">
				<AlertCircle size="28" class="text-red-500" />
				<span class="font-medium text-red-700">{uploadError}</span>
				<button
					type="button"
					onclick={retryInit}
					class="mt-2 px-4 py-2 text-sm font-medium text-red-600 hover:text-red-800 underline"
				>
					Try again
				</button>
			</div>
		</div>
	{:else if uploadUrl}
		<div class="w-full">
			<!-- Kept in the DOM for the whole upload; hidden once a file is chosen -->
			<div class:hidden={!!file}>
				<mux-uploader
					bind:this={uploaderElement}
					endpoint={uploadUrl}
					no-progress
					no-status
					no-retry
					onuploadstart={handleUploadStart}
					onsuccess={handleUploadSuccess}
					onprogress={handleProgress}
					onuploaderror={handleError}
					class="w-full"
				></mux-uploader>
			</div>

			{#if file}
				<div class="upload-panel w-full p-4 border border-gray-200 rounded-xl bg-gray-50">
					<div class="flex items-start gap-3">
						<div class="flex-shrink-0 mt-0.5">
							{#if uploadComplete}
								<CheckCircle size="20" class="text-green-600" />
							{:else}
								<FileText size="20" class="text-gray-500" />
							{/if}
						</div>
						<div class="flex-1 min-w-0">
							<p class="font-medium text-gray-800 truncate" title={file.name}>{file.name}</p>
							<p class="text-xs text-gray-500 mt-0.5">
								{#if uploadComplete}
									Uploaded {formatBytes(file.size)} — saving…
								{:else if paused}
									Paused · {formatBytes(bytesSent)} of {formatBytes(file.size)}
								{:else}
									Uploading {formatBytes(bytesSent)} of {formatBytes(file.size)}
									{#if bytesPerSecond > 0}· {formatBytes(bytesPerSecond)}/s{/if}
									· {formatDuration(secondsLeft)}
								{/if}
							</p>
						</div>
						<span class="text-sm font-semibold text-gray-700 tabular-nums">{Math.floor(uploadProgress)}%</span>
					</div>

					<div class="mt-3 h-2 bg-gray-200 rounded-full overflow-hidden">
						<div
							class="progress-fill h-full transition-all duration-300"
							class:is-paused={paused}
							style="width: {uploadProgress}%"
						></div>
					</div>

					{#if !uploadComplete}
						<div class="flex items-center justify-between mt-3">
							<p class="text-xs text-gray-500">Keep this window open until the upload finishes.</p>
							<button
								type="button"
								onclick={togglePause}
								class="text-xs font-medium text-gray-600 hover:text-gray-900 underline"
							>
								{paused ? 'Resume' : 'Pause'}
							</button>
						</div>
					{:else}
						<p class="text-xs text-gray-500 mt-3">
							Mux will now process the video. You can follow its progress in the materials list.
						</p>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* Style the Mux uploader web component */
	:global(mux-uploader) {
		--uploader-background: #f9fafb;
		--uploader-border: 2px dashed #d1d5db;
		--uploader-border-radius: 0.75rem;
		--button-background-color: #c59a6b;
		--button-hover-background-color: #b08958;
	}

	:global(mux-uploader::part(drop-zone)) {
		padding: 1.5rem;
	}

	:global(mux-uploader::part(file-select-button)) {
		font-weight: 500;
	}

	.progress-fill {
		background: var(--course-accent-light, #c59a6b);
	}

	.progress-fill.is-paused {
		background: #9ca3af;
	}
</style>
