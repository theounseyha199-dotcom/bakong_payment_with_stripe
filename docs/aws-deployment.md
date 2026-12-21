# GM Coffee AWS deployment
## Automatic releases for the combined app

Push reviewed changes to `production` in `theounseyha199-dotcom/bakong_payment_with_stripe`. The buyer-only main branch and pull requests cannot publish this stack. Treat production write access as server deployment access.

The CI workflow tests both services, builds both images on GitHub, and uses GitHub OIDC to upload a short-lived archive to private S3 storage. Systems Manager runs GM-Coffee-Release on the existing EC2 instance. The release checks the SHA, runs forward migrations, replaces the application containers, refreshes Caddy and checks the public health and home pages. A brief interruption is possible. Keep migrations compatible with the previous version. Automatic rollback restores application images only.

Check GitHub Actions for the deploy job and use the SSM command ID for diagnostics. Revert a broken commit and push the revert to production. Avoid force pushes. The server requires a clean detached checkout at /opt/gm-coffee/release with its existing protected .env.production and Docker volumes. Keep secrets on the server.

The gm-coffee-delivery CloudFormation stack in ap-southeast-1 uses deployment/aws/delivery.json. Changes to this stack and the root-owned /usr/local/sbin/gm-coffee-release (deployment/aws/release.sh, mode 0700) require separate administrator installation. Leave the private /opt/gm-coffee/incoming directory in place. The current frontend build uses the public GM Coffee site origin and no Stripe publishable key.

**Proposed, pending explicit provisioning approval.** Singapore (`ap-southeast-1`), one Ubuntu 24.04 LTS x86-64 `t3.small`, 20 GiB encrypted gp3, an auto-assigned public IPv4 and an existing public subnet. CloudFormation resolves Canonical's AMI from SSM. The template uses standard CPU credits and IMDSv2. [Canonical Ubuntu AMI guide](https://documentation.ubuntu.com/aws/aws-how-to/instances/build-cloudformation-templates/)

```mermaid
flowchart LR
    I[Internet] -->|80 and 443| C[Caddy]
    C -->|Store and Admin| F[Next.js 3000]
    C -->|API and uploads| B[FastAPI 8001]
    F -->|Authorized server-side requests| B
    B --> P[(PostgreSQL 5432)]
    B --> S[Stripe Sandbox API]
    S -->|HTTPS webhook| C
    B --> M[Bakong Mock]
    P --- E[(Encrypted EBS)]
    B --- E
```

Only Caddy publishes ports. PostgreSQL joins the internal data network. Backend uses port 8001 for internal HTTP, and Next.js uses 3000. The generic API route and upload routes go to FastAPI. Next.js retains its own Admin product proxy under `/admin/products/api`. Caddy passes the Stripe signature header and raw request body through; its 6 MB body limit allows multipart overhead for the Backend 5 MiB image limit. Caddy manages certificates, stores them in a persistent volume, and redirects HTTP to HTTPS once the hostname is configured. An existing hostname you control is the simplest option. An Elastic IP or new domain would require separate cost evaluation and approval.

## Account preflight

This workspace has no connected AWS MCP tool. AWS CLI could not reach the AWS Sign-In token endpoint to authenticate. Resource inventory, Free Plan eligibility, account costs, credits and permissions are therefore unverified. Use a working authenticated AWS session with read permissions for STS, EC2, SSM, Free Tier and Billing. On your machine, use `aws login --profile default` only if the existing login needs refreshing. Keep all account identifiers and authentication output private.

```bash
aws sts get-caller-identity --query "'authenticated'" --output text
aws ec2 describe-instances --region ap-southeast-1 --query 'length(Reservations[].Instances[])'
aws ec2 describe-volumes --region ap-southeast-1 --query 'length(Volumes[])'
aws ec2 describe-addresses --region ap-southeast-1 --query 'length(Addresses[])'
aws ec2 describe-vpcs --region ap-southeast-1 --query 'length(Vpcs[])'
aws ec2 describe-route-tables --region ap-southeast-1 --query 'length(RouteTables[])'
aws ssm get-parameter --region ap-southeast-1 --name /aws/service/canonical/ubuntu/server/noble/stable/current/amd64/hvm/ebs-gp3/ami-id --query 'Parameter.Value'
aws ec2 describe-instance-types --region ap-southeast-1 --instance-types t3.micro t3.small t4g.small --query 'InstanceTypes[].{Type:InstanceType,Eligible:FreeTierEligible,Architectures:ProcessorInfo.SupportedArchitectures}'
aws cloudformation validate-template --region ap-southeast-1 --template-body file://deployment/aws/ec2.yml --query Description
```

In Billing and Cost Management, review the account plan, [Credits](https://console.aws.amazon.com/billing/home#/credits), [Free Tier](https://console.aws.amazon.com/billing/home#/freetier), [Bills](https://console.aws.amazon.com/billing/home#/bills), and Cost Explorer. `FreeTierEligible` is an instance catalog flag and does not establish this account's entitlement. Review the nominated public subnet's route to an Internet Gateway, instance capacity in its AZ, and least-privilege stack/SSM permissions before launch.

## After approval

Create or update the dedicated stack from `deployment/aws/ec2.yml` using a reviewed CloudFormation change set. Pass `VpcId` and `PublicSubnetId` and acknowledge `CAPABILITY_IAM` for the Session Manager instance profile. Verify the instance registers with SSM before continuing. The Security Group allows TCP 80/443 inbound and uses Session Manager for management. The supplied cloud-init installs Docker/Compose and Git from Ubuntu packages without secrets. Inspect `cloud-init status` and verify Docker readiness through SSM. If the instance is not registered, check its instance profile, SSM agent and HTTPS egress before using another management path.

The last verified source commit on GitHub is `36c20b57ec4c7093ac592fe931857f581bbf208d`. Deploy using the full SHA of the reviewed release that **also contains this deployment configuration**. This configuration must be committed and reviewed before release. In an SSM session, clone the public repository under `/opt/gm-coffee` with sudo and check out the reviewed SHA using `git checkout --detach <SHA>`. A deployment uses a new database volume. Keep all local historical data on the original machine.

Generate the environment without printing the generated secrets:

```bash
sudo python3 deployment/aws/generate-env.py coffee.your-domain.example operator@your-domain.example
sudo docker compose --env-file .env.production -f docker-compose.prod.yml build backend frontend
sudo docker compose --env-file .env.production -f docker-compose.prod.yml up -d --wait postgres
sudo docker compose --env-file .env.production -f docker-compose.prod.yml run --rm migrate
sudo docker compose --env-file .env.production -f docker-compose.prod.yml up -d --wait
sudo docker compose --env-file .env.production -f docker-compose.prod.yml ps
```

Replace the example hostname and contact with actual values. The environment file is mode 0600. Use a secure private channel for authorized operators to retrieve the generated dashboard password. Use a secure file transfer or a separately approved AWS Systems Manager SecureString workflow for payment secrets. Do not send secrets in Run Command text, terminal history, logs, CI variables intended for public values, or chat. Leave Stripe configuration blank until delivery is ready. Production Compose defaults to Bakong Mock and keeps Stripe in Sandbox. In demo, set `MOCK_SCENARIO=pending` or temporarily set `paid` for a clearly marked simulation.

For a standalone installation outside the production pipeline, use the manually started **Production container check** workflow before release. Prefer pulling prebuilt images tagged by source SHA and pinned by digest using `BACKEND_IMAGE` and `FRONTEND_IMAGE`, then use `up --no-build`. The workflow currently validates images and the database in GitHub Actions and requires no AWS trust or secrets. The production branch uses the automatic deployment process above. If building on EC2, build before starting runtime services and monitor memory/disk. Keep the prior approved image digests so code rollback can use the same volumes. Preserve production data and avoid schema downgrades during rollback.

## Stripe public endpoint and verification

After provisioning, confirm valid HTTPS and same-origin APIs. In the correct Stripe Sandbox, go to Workbench → Webhooks → add an endpoint for `https://<hostname>/webhooks/stripe`. Use the signing secret issued for that destination. Subscribe to supported Checkout completion/expiry and async success/failure, PaymentIntent success/failure/cancellation, and refund create/update/failure and charge refunded events as listed in [Stripe integration](stripe-sandbox.md). Set the Sandbox keys securely. Rebuild the frontend when the publishable key changes, since Next.js embeds that public value at build time. Backend callback origin is derived from the approved hostname. [Stripe Webhooks](https://docs.stripe.com/webhooks)

Run these checks with the actual name:

```bash
curl --fail --show-error --silent "https://$APP_HOST/health"
curl --fail --show-error --silent "https://$APP_HOST/api/v1/products?currency=USD"
curl --fail --show-error --silent "https://$APP_HOST/api/v1/products?currency=KHR"
curl --silent --output /dev/null --write-out '%{http_code}\n' -X POST "https://$APP_HOST/webhooks/stripe"
```

An unsigned webhook with Stripe configured should return 400, without affecting orders. Inspect certificate name and expiration, verify the security group and ownership checks, and run sandbox success/decline/3DS, full/partial refund and Bakong mock dual-currency tests from the [verification matrix](final-verification-matrix.md). A provider connection probe alone does not verify payment. Mark all 38 cloud outcomes pending until the applicable case is tested. See the [cloud verification matrix](aws-deployment-verification.md). No public URL, HTTPS certificate, AWS deployment, webhook or payment flow was verified at preparation time.

## Backup, restore and teardown

On the host, make a protected logical dump and copy it to separately controlled encrypted storage. Back up the product-upload volume with app writes paused when consistent media recovery matters.

```bash
umask 077
sudo docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U coffee -d coffee_demo -Fc > gm-coffee.dump
```

Test restore into a **separate empty database** using `pg_restore --exit-on-error --no-owner`, then inspect migration version, product prices and row counts. A dump on the same root volume does not protect against volume loss. A schema-forward rollback uses the previous verified image only when compatible with the current migration. Avoid `docker compose down --volumes` on the demo host.

Use EC2 Stop/Start to suspend compute between demonstrations. Retained storage keeps incurring charges, and an auto-assigned public IPv4 might change. Update your DNS A record after a restart. The CloudFormation instance and root volume have retention controls. After a verified backup and explicit cleanup approval, terminate the retained instance deliberately, verify no remaining attachments, delete the retained volume and remove unused resources and DNS records. See [cost management](aws-cost-management.md).

## Public API reference

Open `https://<hostname>/scalar` after rebuilding the backend image and reloading
Caddy. Scalar reads `/openapi.json` and sends requests directly to the same
origin. Its browser bundle is pinned to a release on jsDelivr. Use the public
`GET /api/v1/products?currency=USD` endpoint to try it. Private endpoints retain
their existing session or admin authorization.

## Enable real Bakong KHQR

On the deployment host, edit the protected `.env.production` in place. Set
`BAKONG_MODE=real`, `BAKONG_API_BASE_URL` to your authorized **production** NBC origin,
and fill in `BAKONG_API_TOKEN`, `BAKONG_ACCOUNT_ID`, `BAKONG_MERCHANT_NAME` and
`BAKONG_MERCHANT_CITY`. Leave the merchant ID and acquiring bank empty for Individual
KHQR. Confirm that the receiving account supports the currency you plan to accept.

From the approved release checkout, build and check the account without replacing
the running backend:

```bash
sudo docker compose --env-file .env.production -f docker-compose.prod.yml build backend
sudo docker compose --env-file .env.production -f docker-compose.prod.yml run --rm --no-deps backend python -m scripts.check_bakong_account
```

After the read-only check succeeds, restart only the backend with the new environment:

```bash
sudo docker compose --env-file .env.production -f docker-compose.prod.yml up -d --no-deps --wait backend
curl -fsS "https://$APP_HOST/health/bakong"
```

Look for `mode: real` and `configured: true`. Caddy's Scalar route also requires a
Caddy configuration reload if deploying it in this release. Create a fresh order
to generate the real QR. Previously issued mock QR codes cannot be converted.
Before manually confirming a payment, review the recipient, currency and amount
in the banking app. The account lookup does not verify minimum amounts or settle
a transaction.
