# AWS cost proposal · Singapore

Public Linux On-Demand estimates at 730 hours/month, 20 GiB gp3 at USD 0.096/GiB-month, and one in-use public IPv4 at USD 0.005/hour. These are gross estimates before credits and taxes. [Singapore EC2 prices](https://instances.usage.ai/aws/ec2/region/ap-southeast-1/) · [Singapore EBS rate](https://aws-pricing.com/ap-southeast-1.html) · [AWS Public IPv4](https://aws.amazon.com/vpc/pricing/)

| Instance | Architecture and RAM | Compute | gp3 | IPv4 | Estimated base monthly |
|---|---|---:|---:|---:|---:|
| t3.micro | x86-64, 1 GiB | $9.64 | $1.92 | $3.65 | $15.21 |
| t3.small | x86-64, 2 GiB | $19.27 | $1.92 | $3.65 | **$24.84** |
| t4g.small | Arm64, 2 GiB | $15.48 | $1.92 | $3.65 | $21.05 |

**Proposed t3.small.** The 1 GiB option leaves limited headroom for four services. Arm64 images and payment flows have not been tested. Use standard CPU credits to avoid surplus credit fees; sustained load can throttle. The proposed baseline includes no NAT Gateway, load balancer, RDS, EIP, managed backup, or Route 53 hosted zone. Use an existing DNS name. Data transfer above the account's available free allowance, optional gp3 performance, snapshots, hosted zones/domain registration, and applicable taxes are additional. Check [AWS EC2 On-Demand pricing](https://aws.amazon.com/ec2/pricing/on-demand/), [AWS Free Tier FAQ](https://aws.amazon.com/free/free-tier-faqs/), and the account's Pricing Calculator before approving resources.

With eligible credits, an always-on month would use approximately **$24.84** of available credits before extras. The reported roughly $100 is user-provided and unverified. No account plan, balance, expiration, or remaining resource eligibility was obtained. Check [Credits](https://console.aws.amazon.com/billing/home#/credits) and [Free Tier](https://console.aws.amazon.com/billing/home#/freetier). Do not assume all spend is credit-eligible or all services are available under the account's current plan.

Suggested cost notifications are $10, $25, $50, and $80, using a destination confirmed by the owner. Configure them after checking budgets permissions, notification destination and pricing. A budget is an alert, not a hard cap. For an effective short demonstration, stop the instance when idle, monitor retained volume charges, and account for forecast/actual transfer. Plan a recurring backup only after approval of the destination and cost.
