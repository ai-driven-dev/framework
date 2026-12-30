.DEFAULT_GOAL := help
.PHONY: help setup doctor check validate eval reload check-hosts

EVAL_CASE ?= *
EVAL_MODEL ?= claude-sonnet-5-5
EVAL_RUNS ?= 5

help: ## List targets
	@grep -hE '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*## /\t/' | sort

setup: ## Install deps, git hooks, and register+install the plugins in Claude/Codex
	pnpm install --ignore-scripts
	pnpm exec lefthook install --force
	scripts/dev-setup.sh

doctor: ## Check the local toolchain
	./scripts/doctor.sh

check: ## Run the pre-commit checks
	pnpm exec lefthook run pre-commit

validate: ## Check the framework content against its contracts and baseline
	node scripts/check/run.cjs

eval: ## Run the evals/ cases on Claude Code, spends tokens (EVAL_CASE=<flow>/<case>, EVAL_MODEL, EVAL_RUNS)
	@out=evals/results/$$(date -u +%Y-%m-%dT%H-%M-%SZ); status=0; \
	claude plugin eval . --case '$(EVAL_CASE)' --model $(EVAL_MODEL) --runs $(EVAL_RUNS) --concurrency 3 --ablation none --scaffold --trust-plugin --no-publish --allow-tools Bash Write Edit --threshold 1 --max-cost-usd 30 --keep-temp --output-dir $$out || status=$$?; \
	node scripts/eval/digest-runs.cjs $$out/aggregate-result.json || status=$$?; \
	exit $$status

reload: ## Dev: reload all plugins into Claude, Codex, OpenCode, Kilo, Copilot, and Cursor via aidd setup --global
	pnpm --dir cli build
	scripts/dev-sync.sh

check-hosts: ## Dev: table what each installed tool really loads of the plugins
	node scripts/check-hosts.cjs
