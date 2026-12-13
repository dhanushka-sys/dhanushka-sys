// Run from the repository root with an authenticated GitHub CLI.
// GitHub Actions provides its temporary repository token through GH_TOKEN.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { renderSkyline } from './skyline.mjs'

const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`

// Match the profile owner's calendar even when the Actions runner is on UTC.
const response = JSON.parse(execFileSync('gh', [
  'api', 'graphql', '-H', 'Time-Zone: Asia/Colombo',
  '-f', 'query=' + query, '-f', 'login=dhanushka-sys',
], { encoding: 'utf8', timeout: 30000 }))
if (response.errors?.length) throw Error('GitHub returned an incomplete response')

const { contributionCalendar, restrictedContributionsCount } = response.data.user.contributionsCollection
// The calendar already includes the anonymized counts shared by the profile.
const { animated, still } = renderSkyline(contributionCalendar)
console.log(`${contributionCalendar.totalContributions} contributions including ${restrictedContributionsCount} anonymized contributions`)
writeFileSync('assets/after-dark.svg', animated)
writeFileSync('assets/after-dark-still.svg', still)
