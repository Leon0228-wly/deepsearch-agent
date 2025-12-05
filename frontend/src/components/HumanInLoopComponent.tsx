import React, { useState } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  Alert,
  Chip,
} from '@mui/material';
import { Send as SendIcon, Check as CheckIcon, Close as CloseIcon } from '@mui/icons-material';
import { WebSocketMessage } from '../types';

interface HumanInputRequest {
  id: string;
  type: 'confirmation' | 'text_input' | 'selection' | 'correction';
  prompt: string;
  options?: string[];
  currentValue?: string;
}

interface HumanInLoopComponentProps {
  inputRequest: HumanInputRequest;
  onResponse: (requestId: string, response: any) => void;
  onCancel: (requestId: string) => void;
}

const HumanInLoopComponent: React.FC<HumanInLoopComponentProps> = ({
  inputRequest,
  onResponse,
  onCancel,
}) => {
  const [inputValue, setInputValue] = useState(inputRequest.currentValue || '');
  const [selectedOption, setSelectedOption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let response;
      
      switch (inputRequest.type) {
        case 'confirmation':
          response = true;
          break;
        case 'text_input':
        case 'correction':
          response = inputValue;
          break;
        case 'selection':
          response = selectedOption;
          break;
        default:
          response = null;
      }
      
      onResponse(inputRequest.id, response);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    onCancel(inputRequest.id);
  };

  const renderInputForm = () => {
    switch (inputRequest.type) {
      case 'confirmation':
        return (
          <Box>
            <Typography variant="body1" gutterBottom>
              {inputRequest.prompt}
            </Typography>
            <Box display="flex" gap={2} mt={2}>
              <Button
                variant="contained"
                color="primary"
                startIcon={<CheckIcon />}
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                Confirm
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<CloseIcon />}
                onClick={handleCancel}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        );
        
      case 'text_input':
        return (
          <Box>
            <Typography variant="body1" gutterBottom>
              {inputRequest.prompt}
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={4}
              variant="outlined"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Enter your response..."
              margin="normal"
            />
            <Box display="flex" gap={2} mt={2}>
              <Button
                variant="contained"
                color="primary"
                startIcon={<SendIcon />}
                onClick={handleSubmit}
                disabled={!inputValue.trim() || isSubmitting}
              >
                Submit
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                onClick={handleCancel}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        );
        
      case 'selection':
        return (
          <Box>
            <Typography variant="body1" gutterBottom>
              {inputRequest.prompt}
            </Typography>
            <FormControl fullWidth margin="normal">
              <InputLabel>Select an option</InputLabel>
              <Select
                value={selectedOption}
                onChange={(e) => setSelectedOption(e.target.value)}
                label="Select an option"
              >
                {inputRequest.options?.map((option, index) => (
                  <MenuItem key={index} value={option}>
                    {option}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Box display="flex" gap={2} mt={2}>
              <Button
                variant="contained"
                color="primary"
                startIcon={<CheckIcon />}
                onClick={handleSubmit}
                disabled={!selectedOption || isSubmitting}
              >
                Submit
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                onClick={handleCancel}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        );
        
      case 'correction':
        return (
          <Box>
            <Typography variant="body1" gutterBottom>
              {inputRequest.prompt}
            </Typography>
            {inputRequest.currentValue && (
              <Alert severity="info" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Current value:</strong> {inputRequest.currentValue}
                </Typography>
              </Alert>
            )}
            <TextField
              fullWidth
              multiline
              rows={4}
              variant="outlined"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Enter your correction..."
              margin="normal"
            />
            <Box display="flex" gap={2} mt={2}>
              <Button
                variant="contained"
                color="primary"
                startIcon={<SendIcon />}
                onClick={handleSubmit}
                disabled={!inputValue.trim() || isSubmitting}
              >
                Submit Correction
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                onClick={handleCancel}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        );
        
      default:
        return (
          <Typography variant="body1">
            Unknown input request type: {inputRequest.type}
          </Typography>
        );
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 3, mb: 2, border: '2px solid', borderColor: 'primary.main' }}>
      <Box display="flex" alignItems="center" mb={2}>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          Human Input Required
        </Typography>
        <Chip 
          label={inputRequest.type.replace('_', ' ')} 
          color="primary" 
          size="small" 
        />
      </Box>
      {renderInputForm()}
    </Paper>
  );
};

export default HumanInLoopComponent;