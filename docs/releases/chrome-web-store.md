# Release CTTL to the Chrome Web Store

1. Increase the version in `extension/manifest.json`, `package.json`, and `package-lock.json` together. Chrome requires a higher manifest version for each update.
2. From the successful **Check extension** run for the release commit on `main`, download the `cttl-chrome` artifact and extract `cttl-chrome.zip` from it. Qualify that inner ZIP using the [public release checklist](public-readiness.md). For the browser smoke test, unpack the ZIP into an empty `dist` directory in a disposable checkout.
3. Attach the exact `cttl-chrome.zip` to the draft GitHub release. Include the source commit, version, known limitations, and SHA-256 in the notes. Tag the release commit `v<manifest-version>`. Magnus publishes the stable release.
4. **Publish to Chrome Web Store** checks the tag and compares the attached ZIP with the passing CI artifact, then submits it to Google. Release while the CI artifact is available. Check the Actions summary for the digest and submission status. Google publishes the update after approval. Check the Developer Dashboard for review or rejection details. [Chrome Web Store API guide](https://developer.chrome.com/docs/webstore/using-api)

If a submission fails before publishing, fix the reported issue and rerun the release workflow. If an earlier release is still in review, retry after Google completes it. For a version that is already in review or published, the workflow reports its status. Keep the release asset and version tied to the qualified bytes.

## One-time publisher setup

1. Enable the Chrome Web Store API in Google Cloud and authorize a dedicated service account in the Chrome Web Store Developer Dashboard under **Account**. The publisher must have 2-Step Verification enabled. [Google’s service account setup](https://developer.chrome.com/docs/webstore/service-accounts)
2. Configure a GitHub OIDC workload identity provider. Map `google.subject=assertion.sub` and `attribute.repository_id=assertion.repository_id`. Restrict the provider to the CTTL release job with the condition below. Grant the pool principal set for `attribute.repository_id/1454422678` the `roles/iam.workloadIdentityUser` role on the service account. [Google’s deployment pipeline setup](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)

   ```text
   assertion.repository_id == '1454422678' &&
   assertion.sub == 'repo:groktopus/cttl:environment:chrome-web-store' &&
   assertion.event_name == 'release' &&
   assertion.workflow_ref.startsWith('groktopus/cttl/.github/workflows/chrome-web-store.yml@refs/tags/v')
   ```

3. Create the GitHub Actions environment `chrome-web-store` and allow deployment from version tags matching `v*`. Add these environment variables. [GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

   | Variable | Value |
   | --- | --- |
   | `CWS_PUBLISHER_ID` | Publisher UUID from the Chrome Web Store Developer Dashboard |
   | `CWS_WORKLOAD_IDENTITY_PROVIDER` | Full provider resource name beginning with `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/` |
   | `CWS_SERVICE_ACCOUNT` | The linked Google Cloud service account email |
