.DEFAULT_GOAL := verify
.PHONY: install lint typecheck limits test test-edge test-db verify clean

install:          ## Sincroniza dependencias
	npm install

lint:             ## Estilo y reglas de Expo
	npx expo lint

typecheck:        ## Tipos estrictos
	npx tsc --noEmit

limits:           ## Techos 250/60 y nombres prohibidos (prohibiciones 8-10)
	bash scripts/check_limits.sh

test: test-edge   ## Pruebas rápidas disponibles localmente

test-edge:        ## Pruebas unitarias de la Edge Function
	deno test --node-modules-dir=manual --allow-env --allow-net supabase/functions/tests/booking-transition.test.ts

test-db:          ## Pruebas PostgreSQL (requiere Supabase CLI + Docker)
	supabase test db

verify: lint typecheck limits   ## Lo que CI exige antes de una PR

clean:
	rm -rf node_modules/.cache .expo/
