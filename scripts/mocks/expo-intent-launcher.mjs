export const ActivityAction = {
  ACTION_VIEW: 'android.intent.action.VIEW',
};

export const ActivityFlags = {
  FLAG_ACTIVITY_NEW_TASK: 268435456,
  FLAG_GRANT_READ_URI_PERMISSION: 1,
};

export async function startActivityAsync(activityAction, options) {
  return { resultCode: 0 };
}

export default {
  ActivityAction,
  ActivityFlags,
  startActivityAsync,
};
