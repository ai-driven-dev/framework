.DEFAULT_GOAL := help
.PHONY: help setup doctor check validate eval eval-interactive eval-host reload check-hosts

# The model the eval suite runs on, how many runs each case gets, and how many go at once.
EVAL_MODEL ?= claude-sonnet-5-5
EVAL_JOBS ?= 3
EVAL_RUNS ?= 5
EVAL_CONFIG ?= $(HOME)/.claude-eval
EVAL_BUDGET_USD ?= 30
EVAL_OUT := evals/results/$(shell date -u +%Y-%m-%dT%H-%M-%SZ)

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

eval: ## Run the skill and flow eval suite in evals/ with Claude Code (spends tokens: EVAL_MODEL, EVAL_RUNS, EVAL_JOBS, EVAL_BUDGET_USD)
	@status=0; claude plugin eval . --model $(EVAL_MODEL) --runs $(EVAL_RUNS) --concurrency $(EVAL_JOBS) --ablation none --scaffold --trust-plugin --no-publish --allow-tools Bash Write Edit --threshold 1 --max-cost-usd $(EVAL_BUDGET_USD) --keep-temp --output-dir $(EVAL_OUT) || status=$$?; \
	node scripts/eval/digest-runs.cjs $(EVAL_OUT)/aggregate-result.json || status=$$?; \
	exit $$status

eval-interactive: ## Run the interactive evals/ cases in tmux, held then answered (CLAUDE_CONFIG_DIR logged in: EVAL_CONFIG, EVAL_MODEL, EVAL_RUNS, EVAL_JOBS)
	node scripts/eval/interactive.cjs --config $(EVAL_CONFIG) --model $(EVAL_MODEL) --runs $(EVAL_RUNS) --jobs $(EVAL_JOBS)

eval-host: ## Run the evals/ suite on another tool, llm graders unscored (HOST=opencode|codex, MODEL=<id>, EVAL_RUNS, EVAL_JOBS)
	node scripts/eval/run.cjs --host $(HOST) --model $(MODEL) --runs $(EVAL_RUNS) --jobs $(EVAL_JOBS)

reload: ## Dev: reload all plugins into Claude, Codex, OpenCode, Kilo, Copilot, and Cursor via aidd setup --global
	pnpm --dir cli build
	scripts/dev-sync.sh

check-hosts: ## Dev: table what each installed tool really loads of the plugins
	node scripts/check-hosts.cjs
