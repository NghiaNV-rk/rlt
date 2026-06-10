import axios from 'axios';

/**
 * Log time on a Redmine issue on behalf of a user.
 *
 * @param {object} opts
 * @param {string} opts.baseUrl    - Redmine base URL, e.g. https://redmine.example.com
 * @param {string} opts.apiKey     - Redmine API key of the acting user
 * @param {number} opts.issueId    - Redmine issue ID
 * @param {number} opts.hours      - Hours to log (decimal OK, e.g. 1.5)
 * @param {string} opts.date       - Date in YYYY-MM-DD format
 * @param {string} [opts.comment]    - Optional comment / work description
 * @param {number} [opts.activityId] - Activity ID (leave empty to use Redmine default)
 * @param {Array<{id:number,value:string}>} [opts.customFields] - Custom field values
 */
export async function logTime({ baseUrl, apiKey, issueId, hours, date, comment = '', activityId, customFields }) {
  const body = {
    time_entry: {
      issue_id: issueId,
      spent_on: date,
      hours,
      comments: comment,
      ...(activityId ? { activity_id: activityId } : {}),
      ...(customFields?.length ? { custom_fields: customFields } : {}),
    },
  };

  const response = await axios.post(
    `${baseUrl.replace(/\/$/, '')}/time_entries.json`,
    body,
    {
      headers: {
        'X-Redmine-API-Key': apiKey,
        'Content-Type': 'application/json',
      },
    }
  );

  return response.data.time_entry;
}

/**
 * Fetch available time entry activities for validation.
 */
export async function getActivities({ baseUrl, apiKey }) {
  const response = await axios.get(
    `${baseUrl.replace(/\/$/, '')}/enumerations/time_entry_activities.json`,
    { headers: { 'X-Redmine-API-Key': apiKey } }
  );
  return response.data.time_entry_activities;
}
