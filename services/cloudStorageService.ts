import { WEB_APP_URL } from './googleSheetService';

// This service connects to a Google Apps Script to manage teacher recordings on Google Drive.
// Recordings are stored as raw PCM data in text files for maximum compatibility.

const handleError = (error: unknown, context: string) => {
    console.error(`Lỗi khi ${context}:`, error);
    // This function now only logs the error, allowing the calling function to return a default value.
};

const fetchWithRetry = async (url: string, options: RequestInit = {}, retries = 3, delay = 500): Promise<Response> => {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            // If response is ok, return it.
            if (response.ok) return response;
            
            // Only retry on 5xx server errors. For 4xx client errors, fail immediately.
            if (response.status >= 500 && i < retries - 1) {
                console.warn(`Yêu cầu thất bại (lỗi máy chủ ${response.status}). Đang thử lại... (${i + 1}/${retries})`);
                await new Promise(res => setTimeout(res, delay * Math.pow(2, i))); // Exponential backoff
                continue;
            }

            // Return the failed response if it's not a server error or after all retries.
            return response;
        } catch (error) {
             // Retry on network errors as well.
            if (i < retries - 1) {
                console.warn(`Yêu cầu thất bại (lỗi mạng). Đang thử lại... (${i + 1}/${retries})`);
                await new Promise(res => setTimeout(res, delay * Math.pow(2, i)));
                continue;
            }
            // Rethrow the error after the last attempt.
            throw error;
        }
    }
    // This part should be unreachable, but it's here for type safety.
    throw new Error("Yêu cầu thất bại sau tất cả các lần thử lại.");
};


/**
 * Saves a PCM recording for a specific lesson to Google Drive.
 * @param lessonId - The ID of the lesson.
 * @param base64Pcm - The base64-encoded string of the raw PCM audio data.
 */
export const saveRecording = async (lessonId: string, base64Pcm: string): Promise<void> => {
    if (!WEB_APP_URL || WEB_APP_URL.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE")) {
        throw new Error("Google Apps Script URL is not configured.");
    }
    try {
        await fetch(WEB_APP_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
              'Content-Type': 'text/plain;charset=utf-8',
            },
            body: JSON.stringify({
                action: 'saveRecording',
                lessonId: lessonId,
                audioData: base64Pcm,
            })
        });
    } catch (error) {
        handleError(error, 'lưu bản ghi âm');
        throw new Error(`Lỗi khi lưu bản ghi âm: ${error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định."}`);
    }
};

/**
 * Retrieves a base64 PCM string of a recording for a specific lesson.
 * @param lessonId - The ID of the lesson.
 * @returns A promise that resolves with the base64 PCM string or null if not found.
 */
export const getRecording = async (lessonId: string): Promise<string | null> => {
    if (!WEB_APP_URL || WEB_APP_URL.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE")) {
        console.warn("Google Apps Script URL is not configured. Cannot get recording.");
        return null;
    }
    try {
        const urlWithCacheBust = `${WEB_APP_URL}?action=getRecordingData&lessonId=${encodeURIComponent(lessonId)}&t=${new Date().getTime()}`;
        const response = await fetchWithRetry(urlWithCacheBust);
        
        if (!response.ok) {
            throw new Error(`Network response for data was not ok (${response.status} ${response.statusText})`);
        }
        
        const result = await response.json();

        if (result.result === 'success' && result.audioData) {
            return result.audioData;
        }
        
        if(result.result === 'error') {
            console.error('Google Script error:', result.message);
        }

        return null;
    } catch (error) {
        handleError(error, 'lấy và xử lý bản ghi âm');
        return null;
    }
};


/**
 * Deletes a recording for a specific lesson from Google Drive.
 * @param lessonId - The ID of the lesson.
 */
export const deleteRecording = async (lessonId: string): Promise<void> => {
    if (!WEB_APP_URL || WEB_APP_URL.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE")) {
        throw new Error("Google Apps Script URL is not configured.");
    }
    try {
        await fetch(WEB_APP_URL, {
            method: 'POST',
            mode: 'no-cors',
             headers: {
              'Content-Type': 'text/plain;charset=utf-8',
            },
            body: JSON.stringify({
                action: 'deleteRecording',
                lessonId: lessonId
            })
        });
    } catch (error) {
        handleError(error, 'xóa bản ghi âm');
        throw new Error(`Lỗi khi xóa bản ghi âm: ${error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định."}`);
    }
};

/**
 * Lists all lesson IDs that have a custom teacher recording in Google Drive.
 * @returns A promise that resolves with a Set of lesson IDs.
 */
export const listRecordedLessons = async (): Promise<Set<string>> => {
    if (!WEB_APP_URL || WEB_APP_URL.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE")) {
        console.warn("Google Apps Script URL is not configured. Cannot list recordings.");
        return new Set();
    }
    try {
        const urlWithCacheBust = `${WEB_APP_URL}?action=listRecordings&t=${new Date().getTime()}`;
        const response = await fetchWithRetry(urlWithCacheBust);
         if (!response.ok) {
            throw new Error(`Network response was not ok (${response.status} ${response.statusText})`);
        }
        const result = await response.json();
        if (result.result === 'success' && Array.isArray(result.lessonIds)) {
            return new Set(result.lessonIds.filter(Boolean));
        }
        return new Set();
    } catch (error) {
        handleError(error, 'lấy danh sách ghi âm');
        return new Set();
    }
};
