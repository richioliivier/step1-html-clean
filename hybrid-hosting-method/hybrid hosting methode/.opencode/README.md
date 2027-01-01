# Hybrid Hosting Project - OpenCode Configuration

This project is configured with ZCode AGENTS.md policy and has specialized OpenCode commands for development and deployment.

## Available Commands

- `/deploy` - Deploy the hybrid hosting project
- `/test` - Run comprehensive tests
- `/analyze` - Analyze project structure and code
- `/fix` - Fix issues in the project

## Agents

This project uses the free/orchestrator agent which can distribute work across multiple free agents:
- free/opencode/big-pickle - General coding / agentic work
- free/opencode/mimo-v2.6-flash-free - Fast general / coding
- free/opencode/iceman-free - General coding backup
- free/opencode/nemotron-3.5-lightning-free - Fast, 1M-context repo/document analysis
- free/zai/glm-4.5-flash - General chat / writing
- free/zai/glm-4.7-flash - Preferred Z.AI free model for general / writing

## ZCode Policy

The ZCode workspace policy (AGENTS.md) is applied to all agents working on this project.