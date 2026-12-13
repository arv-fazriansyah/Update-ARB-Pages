#!/usr/bin/env python3
from browser_use import Agent
import asyncio

async def main():
    agent = Agent(
        task="Go to http://127.0.0.1:8788, upload the file 'C:/Users/Fazriansyah/Documents/Aplikasi Excel - Mentahan/v12.12.2026 - ARB - BOS 2027_final-SD_Cikalongwetan.xlsb' using the file input, click the 'Update berkas' button, wait for the processing to complete, and click the download link"
    )
    result = await agent.run()
    print(result)

asyncio.run(main())