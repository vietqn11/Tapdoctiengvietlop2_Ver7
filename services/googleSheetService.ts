import { SavedResult } from '../types';

// HƯỚỚNG DẪN:
// 1. Dán URL Web App của Google Apps Script của bạn vào biến WEB_APP_URL bên dưới.
// 2. Xóa hết mã cũ và dán toàn bộ đoạn mã trong phần "--- GOOGLE APPS SCRIPT ---" ở cuối file này vào trình soạn thảo script của bạn (Code.gs).
//    - BƯỚC QUAN TRỌNG: Hãy tạo một script độc lập tại script.google.com.
//    - LẤY ID CỦA GOOGLE SHEET: Mở file Google Sheet bạn muốn dùng, nhìn vào URL, sao chép chuỗi ký tự ở giữa (ví dụ: .../d/ABC123XYZ/edit) và dán vào biến SPREADSHEET_ID trong script.
// 3. Triển khai lại Apps Script của bạn (Deploy > Manage deployments > Edit > New version).
//    - Trong mục "Who has access", chọn "Anyone" (Bất kỳ ai).
//    - CẤP QUYỀN: Google sẽ yêu cầu bạn cấp quyền cho script. Hãy chấp nhận các quyền này.
// ĐÃ CẬP NHẬT URL SCRIPT CỦA BẠN:
export const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwQQ58_ldYzs2lw2pxim4CRI9QXQ2gGPbgIufwcYlL3HwzcuVIXkYhIuHaW4YLOLLEl/exec';

export const saveResultToGoogleSheet = async (result: SavedResult): Promise<void> => {
    if (!WEB_APP_URL || WEB_APP_URL.includes("YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE")) {
        console.warn('URL của Google Apps Script chưa được cấu hình. Bỏ qua việc lưu vào Google Sheet.');
        return;
    }

    try {
        const errorsString = result.resultData.errors
            .map(err => `"${err.studentWord || '(bỏ qua)'}" -> "${err.originalWord || '(thêm từ)'}"`)
            .join('; ');

        const params = {
            action: 'saveResult',
            timestamp: new Date(result.timestamp).toLocaleString('vi-VN'),
            userName: result.user.name,
            className: result.user.className,
            lessonId: result.lessonId,
            lessonTitle: result.lessonTitle,
            overallFeedback: result.resultData.overallFeedback,
            scoreFluency: result.resultData.scores.fluency.toString(),
            scorePronunciation: result.resultData.scores.pronunciation.toString(),
            scoreAccuracy: result.resultData.scores.accuracy.toString(),
            scoreOverall: result.resultData.scores.overall.toString(),
            errorsList: errorsString,
        };
        
        const queryString = new URLSearchParams(params).toString();
        const requestUrl = `${WEB_APP_URL}?${queryString}`;

        await fetch(requestUrl, {
            method: 'GET',
            mode: 'no-cors',
        });

        console.log('Đã gửi yêu cầu lưu kết quả vào Google Sheet.');

    } catch (error) {
        console.error('Lỗi mạng khi gửi dữ liệu đến Google Sheet:', error);
    }
};

/*
--- GOOGLE APPS SCRIPT (dán vào file Code.gs của bạn) ---
// PHIÊN BẢN 12.0 - Khắc phục lỗi iPhone triệt để

// --- CẤU HÌNH ---
// 1. Mở file Google Sheet bạn muốn dùng để lưu dữ liệu.
// 2. Nhìn lên thanh địa chỉ trình duyệt, URL sẽ có dạng: https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
// 3. Sao chép phần SPREADSHEET_ID đó và dán vào biến bên dưới.
const SPREADSHEET_ID = "1gMOUzR5A1s4sWd_L6Q-7e9b-H5c_nZ_mX_nJ_sY_pQ_k"; // VÍ DỤ: "1abcde..."
const SCRIPT_VERSION = "12.0";

const SHEET_RESULTS_NAME = "LichSuDoc";
const SHEET_AUDIO_NAME = "AudioRecordings";
const DRIVE_FOLDER_NAME = "LuyenDocTeacherAudio_PCM_v4"; // Tên thư mục mới để đảm bảo tương thích

// --- CÁC HÀM TIỆN ÍCH ---

function getSpreadsheet() {
  if (SPREADSHEET_ID === "YOUR_SPREADSHEET_ID_HERE" || SPREADSHEET_ID.length < 20) {
    throw new Error("Chưa cấu hình SPREADSHEET_ID. Vui lòng mở file script (Code.gs) và dán ID của Google Sheet vào biến SPREADSHEET_ID.");
  }
  try {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch(e) {
    throw new Error("Không thể mở Google Sheet với ID được cung cấp. Vui lòng kiểm tra lại ID và quyền truy cập. Lỗi gốc: " + e.message);
  }
}

function getAudioFolder() {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  const folder = DriveApp.createFolder(DRIVE_FOLDER_NAME);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  Logger.log("Đã tạo thư mục mới: " + folder.getName());
  return folder;
}

function getAudioSheet() {
  const spreadsheet = getSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_AUDIO_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_AUDIO_NAME);
    sheet.appendRow(["LessonID", "FileID", "SampleRate", "Timestamp"]);
    sheet.setFrozenRows(1);
    sheet.getRange("A1:D1").setFontWeight("bold");
    Logger.log("Đã tạo trang tính AudioRecordings mới.");
  }
  return sheet;
}

function findFileIdByLessonId(sheet, lessonId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = data.length - 1; i >= 0; i--) {
    if (data[i][0] && data[i][0] == lessonId) {
      return data[i][1];
    }
  }
  return null;
}

function deleteFileAndRow(sheet, fileId) {
    try {
        DriveApp.getFileById(fileId).setTrashed(true);
    } catch (e) {
        Logger.log("Không tìm thấy file để xóa hoặc đã bị xóa: " + fileId + ". Lỗi: " + e.toString());
    }

    const lastRow = sheet.getLastRow();
    if(lastRow < 2) return;
    const data = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    for (let i = data.length - 1; i >= 0; i--) {
        if (data[i][0] && data[i][0] == fileId) {
            sheet.deleteRow(i + 2);
            Logger.log("Đã xóa hàng cho FileID: " + fileId);
            return;
        }
    }
}

// --- BỘ ĐIỀU KHIỂN CHÍNH ---

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  
  let response;
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    if (action === 'saveRecording') {
      response = handleSaveRecording(body);
    } else if (action === 'deleteRecording') {
      response = handleDeleteRecording(body);
    } else {
       response = { "result": "error", "message": "Invalid POST action specified" };
    }
  } catch(error) {
    logError(error, e.postData.contents);
    response = { "result": "error", "message": "POST Error: " + error.message };
  } finally {
    lock.releaseLock();
  }
  
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  let response;
  try {
    const action = e.parameter.action;

    if (action === 'saveResult') {
      response = handleSaveResult(e);
    } else if (action === 'getRecordingData') {
      response = handleGetRecordingData(e.parameter.lessonId);
    } else if (action === 'listRecordings') {
      response = handleListRecordings();
    } else if (action === 'getVersion') {
      response = { "result": "success", "version": SCRIPT_VERSION };
    } else {
       response = { "result": "error", "message": "Invalid GET action specified" };
    }
  } catch(error) {
    logError(error, e.parameter);
    response = { "result": "error", "message": "Script Error: " + error.message };
  } finally {
      lock.releaseLock();
  }

  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(ContentService.MimeType.JSON);
}

// --- CÁC HÀM XỬ LÝ TÁC VỤ ---

function handleSaveResult(e) {
    const sheetName = SHEET_RESULTS_NAME;
    const spreadsheet = getSpreadsheet();
    let sheet = spreadsheet.getSheetByName(sheetName);

    if (!sheet) {
      sheet = spreadsheet.insertSheet(sheetName);
      const headers = ["Thời gian", "Họ và tên", "Lớp", "ID Bài đọc", "Tên bài đọc", "Nhận xét chung", "Điểm lưu loát", "Điểm phát âm", "Điểm chính xác", "Điểm tổng", "Danh sách lỗi"];
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#f2f2f2");
      sheet.setFrozenRows(1);
    }
    
    const params = e.parameter;
    if (!params.timestamp || !params.userName) {
        throw new Error("Dữ liệu lưu kết quả không đầy đủ.");
    }

    const newRow = [params.timestamp, params.userName, params.className, params.lessonId, params.lessonTitle, params.overallFeedback, params.scoreFluency, params.scorePronunciation, params.scoreAccuracy, params.scoreOverall, params.errorsList || "Không có lỗi"];
    sheet.appendRow(newRow);
    SpreadsheetApp.flush();
    return { "result": "success", "data": "Result saved" };
}

function handleSaveRecording(body) {
  const { lessonId, audioData } = body;
  if (!lessonId || !audioData) throw new Error("Dữ liệu ghi âm không đủ (thiếu lessonId hoặc audioData).");

  const fileName = `${lessonId}.txt`;
  const blob = Utilities.newBlob(audioData, "text/plain", fileName);

  const folder = getAudioFolder();
  const audioSheet = getAudioSheet();
  
  const oldFileId = findFileIdByLessonId(audioSheet, lessonId);
  if (oldFileId) {
    deleteFileAndRow(audioSheet, oldFileId);
  }

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  const sampleRate = 16000; // Standardized sample rate from client
  audioSheet.appendRow([lessonId, file.getId(), sampleRate, new Date()]);
  SpreadsheetApp.flush();
  Logger.log(`Đã lưu file PCM dạng text cho ${lessonId}`);

  return { "result": "success", "fileId": file.getId() };
}

function handleDeleteRecording(body) {
    const { lessonId } = body;
    if (!lessonId) throw new Error("Thiếu lessonId để xóa.");

    const audioSheet = getAudioSheet();
    const fileId = findFileIdByLessonId(audioSheet, lessonId);

    if (fileId) {
        deleteFileAndRow(audioSheet, fileId);
        SpreadsheetApp.flush();
        return { "result": "success", "message": `Recording for ${lessonId} deleted.` };
    } else {
        return { "result": "not_found", "message": `No recording found for ${lessonId}.` };
    }
}

function handleGetRecordingData(lessonId) {
  if (!lessonId) throw new Error("Thiếu lessonId.");

  const audioSheet = getAudioSheet();
  const fileId = findFileIdByLessonId(audioSheet, lessonId);

  if (fileId) {
    try {
      const file = DriveApp.getFileById(fileId);
      const base64Data = file.getBlob().getDataAsString();

      return {
        "result": "success",
        "audioData": base64Data
      };

    } catch(e) {
      logError(e, { lessonId: lessonId, fileId: fileId, context: "handleGetRecordingData - file access" });
      return { "result": "error", "message": "Không thể truy cập file trên Drive: " + e.message };
    }
  }

  return { "result": "not_found" };
}

function handleListRecordings() {
  const audioSheet = getAudioSheet();
  const lastRow = audioSheet.getLastRow();
  if (lastRow < 2) return { "result": "success", "lessonIds": [] };

  const data = audioSheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const lessonIds = data.map(row => row[0]).filter(Boolean);

  return { "result": "success", "lessonIds": lessonIds };
}

function logError(error, context) {
  try {
    const spreadsheet = getSpreadsheet();
    let errorSheet = spreadsheet.getSheetByName("ErrorLog");
    if(!errorSheet) {
      errorSheet = spreadsheet.insertSheet("ErrorLog");
      errorSheet.appendRow(["Timestamp", "Script Version", "Error Message", "Stack Trace", "Context"]);
    }
    const contextString = typeof context === 'string' ? context : JSON.stringify(context);
    errorSheet.appendRow([new Date(), SCRIPT_VERSION, error.message, error.stack, contextString]);
  } catch (e) {
    // Failsafe
  }
}
*/