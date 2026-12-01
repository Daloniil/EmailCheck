import { Module } from "@nestjs/common";
import { ANALYZER } from "../../application/tokens";
import { analyzer } from "./analyzer";

@Module({
  providers: [{ provide: ANALYZER, useValue: analyzer }],
  exports: [ANALYZER],
})
export class LmStudioModule {}
