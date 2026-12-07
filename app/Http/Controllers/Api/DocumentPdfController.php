<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Controllers\DocumentController;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

/**
 * The app cannot send its token when a browser opens a PDF, so it asks for a short-lived signed link.
 */
class DocumentPdfController extends Controller
{
    public function link(Request $request, Document $document): JsonResponse
    {
        abort_if($document->portal !== 'sales', 404);

        return response()->json(['url' => URL::temporarySignedRoute('api.documents.pdf', now()->addMinutes(5), [
            'document' => $document->id,
            'format' => $request->query('format') === 'receipt' ? 'receipt' : 'a4',
        ])]);
    }

    public function show(Request $request, Document $document, DocumentController $documents)
    {
        abort_if($document->portal !== 'sales', 404);

        return $documents->renderPdf($document, $request->query('format') === 'receipt', false);
    }
}
