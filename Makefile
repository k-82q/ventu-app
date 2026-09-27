.DEFAULT_GOAL := verify
.PHONY: install lint typecheck limits test verify clean

install:          ## Sincroniza dependencias
	npm install

lint:             ## Estilo y reglas de Expo
	npx expo lint

typecheck:        ## Tipos estrictos
	npx tsc --noEmit

limits:           ## Techos 250/60 y nombres prohibidos (prohibiciones 8-10)
	bash scripts/check_limits.sh

test:             ## Pruebas (cuando existan)
	@echo "No hay pruebas configuradas todavía. Saltando."

verify: lint typecheck limits   ## Lo que CI exige antes de una PR

clean:
	rm -rf node_modules/.cache .expo/
