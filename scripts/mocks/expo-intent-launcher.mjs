export const ActivityAction = {
  ACTION_VIEW: 'android.intent.action.VIEW',
};

export const ActivityFlags = {
  FLAG_ACTIVITY_NEW_TASK: 268435456,
  FLAG_GRANT_READ_URI_PERMISSION: 1,
};

export const ResultCode = {
  Success: -1,
  Canceled: 0,
  FirstUser: 1,
};

export async function startActivityAsync(activityAction, options) {
  return { resultCode: ResultCode.Canceled };
}

export default {
  ActivityAction,
  ActivityFlags,
  ResultCode,
  startActivityAsync,
};
